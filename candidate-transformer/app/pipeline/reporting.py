"""Run reports — the platform's self-explanation surface.

These dataclasses capture *what the pipeline did* (timings, dedup, conflicts,
confidence) so a run is auditable after the fact. They serialize cleanly to JSON
for the processing report the CLI/API attach alongside the transformed record.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from app.merge.resolver import FieldConflict
from app.validation.schema_validator import ValidationReport


@dataclass
class StageTiming:
    stage: str
    seconds: float


@dataclass
class NormalizationSummary:
    phones_normalized: int = 0
    emails_normalized: int = 0
    skills_canonicalized: int = 0
    locations_resolved: int = 0


@dataclass
class ProcessingReport:
    candidate_id: str
    sources_processed: list[str] = field(default_factory=list)
    sources_failed: list[str] = field(default_factory=list)
    timings: list[StageTiming] = field(default_factory=list)
    total_seconds: float = 0.0

    merged_field_count: int = 0
    duplicates_removed: int = 0
    dedup_details: list[str] = field(default_factory=list)
    fragments_clustered: int = 0

    conflicts: list[FieldConflict] = field(default_factory=list)
    average_confidence: float = 0.0
    normalization: NormalizationSummary = field(default_factory=NormalizationSummary)
    field_policies: dict[str, str] = field(default_factory=dict)

    warnings: list[str] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return {
            "candidate_id": self.candidate_id,
            "sources_processed": self.sources_processed,
            "sources_failed": self.sources_failed,
            "timings": {t.stage: round(t.seconds, 6) for t in self.timings},
            "total_seconds": round(self.total_seconds, 6),
            "statistics": {
                "merged_field_count": self.merged_field_count,
                "duplicates_removed": self.duplicates_removed,
                "fragments_clustered": self.fragments_clustered,
                "average_confidence": round(self.average_confidence, 4),
            },
            "dedup_details": self.dedup_details,
            "normalization_summary": {
                "phones_normalized": self.normalization.phones_normalized,
                "emails_normalized": self.normalization.emails_normalized,
                "skills_canonicalized": self.normalization.skills_canonicalized,
                "locations_resolved": self.normalization.locations_resolved,
            },
            "conflicts": [
                {
                    "field": c.field,
                    "chosen_value": _jsonable(c.chosen_value),
                    "chosen_source": c.chosen_source.display_name,
                    "rejected": [
                        {"source": s.display_name, "value": _jsonable(v)} for s, v in c.rejected
                    ],
                    "policy": c.policy,
                    "explanation": c.explanation,
                }
                for c in self.conflicts
            ],
            "field_policies": self.field_policies,
            "warnings": self.warnings,
        }


def validation_to_dict(report: ValidationReport) -> dict[str, Any]:
    return report.to_dict()


def _jsonable(value: Any) -> Any:
    if hasattr(value, "model_dump"):
        return value.model_dump(mode="json")
    return value
