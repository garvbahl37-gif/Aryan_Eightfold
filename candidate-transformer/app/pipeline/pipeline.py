"""The orchestration pipeline.

This is the conductor: it wires the independently-testable stages together in the
canonical order and produces an auditable result. The pipeline owns *control
flow and robustness* — every adapter call is isolated so a single bad source can
never abort the whole run — but it contains **no business logic** of its own.
Each stage is delegated to the module that owns that responsibility.

    detect -> extract -> normalize (canonical map) -> cluster ->
    resolve (merge/conflict/confidence/provenance) -> project -> validate
"""

from __future__ import annotations

import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Optional

from app.adapters.registry import detect_adapter, get_adapter_for_source
from app.canonical.mapper import normalize_fragment
from app.merge.deduplicator import cluster_fragments
from app.merge.resolver import FIELD_POLICIES, ConflictResolver
from app.models.candidate import Candidate
from app.models.config import ProjectionConfig
from app.models.fragment import CandidateFragment, NormalizedFragment
from app.models.provenance import SourceType
from app.pipeline.reporting import (
    NormalizationSummary,
    ProcessingReport,
    StageTiming,
)
from app.projection.config_engine import ProjectionEngine
from app.utils.logging import PipelineLogger
from app.validation.schema_validator import SchemaValidator, ValidationReport

_STAGE = "Pipeline"


@dataclass
class InputSpec:
    """One input file plus an optional explicit source type (else auto-detect)."""

    path: str | Path
    source_type: Optional[SourceType] = None


@dataclass
class CandidateOutcome:
    candidate: Candidate
    projected: dict[str, Any]
    validation: ValidationReport
    report: ProcessingReport


@dataclass
class PipelineResult:
    outcomes: list[CandidateOutcome] = field(default_factory=list)
    logs: list[str] = field(default_factory=list)

    @property
    def primary(self) -> Optional[CandidateOutcome]:
        return self.outcomes[0] if self.outcomes else None


class _Timer:
    """Context manager that records a stage's wall-clock time into a list."""

    def __init__(self, sink: list[StageTiming], stage: str):
        self.sink, self.stage = sink, stage

    def __enter__(self) -> "_Timer":
        self._t0 = time.perf_counter()
        return self

    def __exit__(self, *exc: object) -> None:
        self.sink.append(StageTiming(self.stage, time.perf_counter() - self._t0))


class Pipeline:
    def __init__(
        self,
        config: ProjectionConfig,
        *,
        logger: Optional[PipelineLogger] = None,
        default_region: str = "IN",
        candidate_id_prefix: str = "candidate",
        timestamp: Optional[str] = None,
    ):
        self.config = config
        self.log = logger or PipelineLogger(echo=True)
        self.default_region = default_region
        self.candidate_id_prefix = candidate_id_prefix
        self.timestamp = timestamp

    # ── public API ───────────────────────────────────────────────────────────
    def run(self, inputs: list[InputSpec]) -> PipelineResult:
        timings: list[StageTiming] = []
        run_t0 = time.perf_counter()

        # 1) Extraction (isolated per source for robustness).
        with _Timer(timings, "extract"):
            fragments, processed, failed = self._extract(inputs)

        if not fragments:
            self.log.warning(_STAGE, "No fragments extracted; nothing to merge")

        # 2) Normalization (canonical mapping).
        with _Timer(timings, "normalize"):
            normalized = [
                normalize_fragment(f, self.log, default_region=self.default_region)
                for f in fragments
            ]
        norm_summary = self._normalization_summary(normalized)

        # 3) Deduplication / clustering into per-candidate groups.
        with _Timer(timings, "cluster"):
            clusters = cluster_fragments(normalized)
        if len(clusters) > 1:
            self.log.info(_STAGE, f"Detected {len(clusters)} distinct candidates")

        outcomes: list[CandidateOutcome] = []
        for idx, cluster in enumerate(clusters, start=1):
            candidate_id = f"{self.candidate_id_prefix}-{idx:03d}"

            # 4) Merge + conflict resolution + confidence + provenance.
            with _Timer(timings, "merge"):
                merge = ConflictResolver(self.log, timestamp=self.timestamp).resolve(
                    cluster, candidate_id
                )

            # 5) Projection.
            with _Timer(timings, "project"):
                projected = ProjectionEngine(self.config, self.log).project(merge.candidate)

            # 6) Validation.
            with _Timer(timings, "validate"):
                validation = SchemaValidator(self.config).validate(projected)
            if not validation.ok:
                for issue in validation.errors:
                    self.log.error("Validation", str(issue))
            else:
                self.log.info("Validation", "Output valid")

            report = self._build_report(
                candidate_id, merge, validation, norm_summary, processed, failed,
                timings, time.perf_counter() - run_t0,
            )
            outcomes.append(
                CandidateOutcome(merge.candidate, projected, validation, report)
            )

        return PipelineResult(outcomes=outcomes, logs=self.log.lines())

    # ── stages ───────────────────────────────────────────────────────────────
    def _extract(
        self, inputs: list[InputSpec]
    ) -> tuple[list[CandidateFragment], list[str], list[str]]:
        fragments: list[CandidateFragment] = []
        processed: list[str] = []
        failed: list[str] = []

        for spec in inputs:
            path = Path(spec.path)
            adapter_cls = (
                get_adapter_for_source(spec.source_type)
                if spec.source_type
                else detect_adapter(path)
            )
            if adapter_cls is None:
                self.log.warning(_STAGE, f"No adapter for '{path.name}'; skipping")
                failed.append(path.name)
                continue
            try:
                fragment = adapter_cls(path, self.log).parse()
                if fragment.is_empty():
                    # Missing/unreadable/empty source — record it but don't let an
                    # empty fragment pollute clustering or become a phantom candidate.
                    self.log.warning(_STAGE, f"'{path.name}' produced no data; skipping")
                    failed.append(path.name)
                    continue
                fragments.append(fragment)
                processed.append(f"{adapter_cls.source_type.display_name} ({path.name})")
            except Exception as exc:  # never let one source crash the run
                self.log.error(_STAGE, f"Adapter failed for '{path.name}': {exc}")
                failed.append(path.name)
        return fragments, processed, failed

    def _normalization_summary(self, frags: list[NormalizedFragment]) -> NormalizationSummary:
        s = NormalizationSummary()
        for f in frags:
            s.phones_normalized += len(f.phones)
            s.emails_normalized += len(f.emails)
            s.skills_canonicalized += len(f.skills)
            s.locations_resolved += 1 if (f.location and f.location.country_code) else 0
        return s

    def _build_report(
        self, candidate_id, merge, validation, norm_summary, processed, failed,
        timings, total_seconds,
    ) -> ProcessingReport:
        return ProcessingReport(
            candidate_id=candidate_id,
            sources_processed=processed,
            sources_failed=failed,
            timings=list(timings),
            total_seconds=total_seconds,
            merged_field_count=merge.merged_field_count,
            duplicates_removed=merge.dedup.total_removed,
            dedup_details=list(merge.dedup.details),
            fragments_clustered=merge.dedup.fragments_clustered,
            conflicts=list(merge.conflicts),
            average_confidence=merge.candidate.overall_confidence,
            normalization=norm_summary,
            field_policies=dict(FIELD_POLICIES),
            warnings=self.log.warnings,
        )
