"""The merge engine: fragments -> one canonical :class:`Candidate`.

This is where the platform's promises are kept:

* **Never overwrite blindly.** Every field has an explicit, documented merge
  policy (see :data:`FIELD_POLICIES`).
* **Deterministic conflict resolution.** When sources disagree, the winner is
  chosen by a fixed rule (source trust priority, or "longest valid name"), never
  by chance or dict ordering.
* **Full provenance + confidence.** Every resolved value records which sources
  supported it and a confidence score with a human-readable justification.
* **Conflicts are surfaced, not silently dropped** — every losing value is kept
  in a :class:`FieldConflict` for the conflict-explanation report.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Callable, Optional

from app.merge.confidence import aggregate_confidence, compute_confidence
from app.merge.deduplicator import DedupStats
from app.models.candidate import (
    Candidate,
    Education,
    Experience,
    FieldValue,
    Link,
    Location,
    Skill,
)
from app.models.fragment import NormalizedFragment
from app.models.provenance import (
    ExtractionMethod,
    ProvenanceEntry,
    SourceType,
    source_priority,
)
from app.utils.logging import PipelineLogger

_STAGE = "Merge"


# ── Reporting structures ─────────────────────────────────────────────────────
@dataclass
class FieldConflict:
    """A documented disagreement between sources on a single field."""

    field: str
    chosen_value: Any
    chosen_source: SourceType
    rejected: list[tuple[SourceType, Any]]
    policy: str
    explanation: str


@dataclass
class MergeResult:
    candidate: Candidate
    conflicts: list[FieldConflict] = field(default_factory=list)
    dedup: DedupStats = field(default_factory=DedupStats)
    merged_field_count: int = 0


#: Human-facing description of each field's merge policy, surfaced in reports
#: and the README so behaviour is documented, not magic.
FIELD_POLICIES: dict[str, str] = {
    "full_name": "Choose the longest valid name; ties broken by source trust.",
    "emails": "Union of all sources after normalization.",
    "phones": "Union of all sources after E.164 normalization.",
    "skills": "Union after canonicalization (dedupe by canonical name).",
    "links": "Union by URL.",
    "headline": "Highest-trust source wins.",
    "years_experience": "Highest-trust source wins; resume-derived values preferred.",
    "location": "Highest-trust source wins (compared by resolved country).",
    "experience": "Merge by company; most complete entry per company.",
    "education": "Merge by institution.",
}


class ConflictResolver:
    """Stateful resolver for one candidate cluster."""

    def __init__(self, logger: Optional[PipelineLogger] = None, timestamp: Optional[str] = None):
        self.log = logger or PipelineLogger(echo=False)
        self.timestamp = timestamp
        self.conflicts: list[FieldConflict] = []
        self.dedup = DedupStats()
        self._merged_fields = 0

    # ── public API ───────────────────────────────────────────────────────────
    def resolve(self, fragments: list[NormalizedFragment], candidate_id: str) -> MergeResult:
        # Process fragments in trust order so "first wins" == "most trusted wins".
        ordered = sorted(fragments, key=lambda f: source_priority(f.source))
        self.dedup.fragments_clustered = len(ordered)

        candidate = Candidate(candidate_id=candidate_id)
        candidate.full_name = self._resolve_name(ordered)
        candidate.emails = self._resolve_str_union(ordered, "emails")
        candidate.phones = self._resolve_str_union(ordered, "phones")
        candidate.location = self._resolve_location(ordered)
        candidate.links = self._resolve_links(ordered)
        candidate.headline = self._resolve_scalar(
            ordered, "headline", lambda f: f.headline, policy="highest_trust"
        )
        candidate.years_experience = self._resolve_years(ordered)
        candidate.skills = self._resolve_skills(ordered)
        candidate.experience = self._resolve_experience(ordered)
        candidate.education = self._resolve_education(ordered)

        # Build the flat provenance ledger + aggregate confidence.
        all_values = candidate.all_field_values()
        ledger: list[ProvenanceEntry] = []
        for fv in all_values:
            ledger.extend(fv.provenance)
        candidate.provenance = ledger
        candidate.overall_confidence = aggregate_confidence([fv.confidence for fv in all_values])

        self.log.info(
            _STAGE,
            f"Merged {self._merged_fields} field-values from {len(ordered)} source(s); "
            f"{len(self.conflicts)} conflict(s), overall confidence "
            f"{candidate.overall_confidence:.2f}",
        )
        return MergeResult(
            candidate=candidate,
            conflicts=self.conflicts,
            dedup=self.dedup,
            merged_field_count=self._merged_fields,
        )

    # ── scalar policies ──────────────────────────────────────────────────────
    def _resolve_name(self, frags: list[NormalizedFragment]) -> Optional[FieldValue[str]]:
        contributions = [(f.source, f.full_name) for f in frags if f.full_name]
        if not contributions:
            return None
        # Policy: longest valid name, ties -> highest trust (frags already sorted).
        winner_source, winner_value = max(
            contributions, key=lambda c: (len(c[1]), -source_priority(c[0]))
        )
        return self._finalize_scalar(
            "full_name", winner_source, winner_value, contributions, policy="longest_valid_name"
        )

    def _resolve_scalar(
        self,
        frags: list[NormalizedFragment],
        field_name: str,
        getter: Callable[[NormalizedFragment], Optional[Any]],
        *,
        policy: str,
    ) -> Optional[FieldValue[Any]]:
        contributions = [(f.source, getter(f)) for f in frags if getter(f) is not None]
        if not contributions:
            return None
        # Highest trust == first in the already-sorted list.
        winner_source, winner_value = contributions[0]
        return self._finalize_scalar(field_name, winner_source, winner_value, contributions, policy)

    def _resolve_years(self, frags: list[NormalizedFragment]) -> Optional[FieldValue[float]]:
        contributions = [
            (f.source, f.years_experience, "years_experience" in f.inferred_fields)
            for f in frags
            if f.years_experience is not None
        ]
        if not contributions:
            return None
        # Policy: a directly-stated value beats an inferred one; among equals,
        # highest trust wins (frags are pre-sorted by trust, so this is stable).
        contributions.sort(key=lambda c: (c[2], source_priority(c[0])))
        winner_source, winner_value, inferred = contributions[0]
        rejected = [(s, v) for s, v, _ in contributions[1:] if v != winner_value]
        had_conflict = bool(rejected)
        breakdown = compute_confidence(
            winner_source, agreeing_sources=self._agree_count(contributions, winner_value, idx=1),
            had_conflict=had_conflict, inferred=inferred,
        )
        self._record_conflict("years_experience", winner_value, winner_source, rejected,
                              "highest_trust", breakdown.explanation, had_conflict)
        return self._make_value("years_experience", winner_value, winner_source,
                                ExtractionMethod.INFERRED if inferred else ExtractionMethod.DIRECT,
                                breakdown.score, contributions_sources=[winner_source])

    def _finalize_scalar(
        self,
        field_name: str,
        winner_source: SourceType,
        winner_value: Any,
        contributions: list[tuple[SourceType, Any]],
        policy: str,
    ) -> FieldValue[Any]:
        agree = self._agree_count(contributions, winner_value)
        rejected = [(s, v) for s, v in contributions if not self._eq(v, winner_value)]
        had_conflict = bool(rejected)
        breakdown = compute_confidence(
            winner_source, agreeing_sources=agree, had_conflict=had_conflict
        )
        self._record_conflict(field_name, winner_value, winner_source, rejected, policy,
                              breakdown.explanation, had_conflict)
        agree_sources = [s for s, v in contributions if self._eq(v, winner_value)]
        return self._make_value(field_name, winner_value, winner_source,
                                ExtractionMethod.DIRECT, breakdown.score, agree_sources)

    # ── union policies ───────────────────────────────────────────────────────
    def _resolve_str_union(
        self, frags: list[NormalizedFragment], field_name: str
    ) -> list[FieldValue[str]]:
        index: dict[str, list[SourceType]] = {}
        total = 0
        for f in frags:
            for value in getattr(f, field_name):
                total += 1
                index.setdefault(value, []).append(f.source)
        removed = total - len(index)
        self._note_dedup(field_name, removed)

        out: list[FieldValue[str]] = []
        for value, sources in index.items():
            breakdown = compute_confidence(sources[0], agreeing_sources=len(set(sources)))
            out.append(self._make_value(field_name, value, sources[0],
                                        ExtractionMethod.NORMALIZED, breakdown.score, sources))
        return out

    def _resolve_links(self, frags: list[NormalizedFragment]) -> list[FieldValue[Link]]:
        index: dict[str, tuple[Link, list[SourceType]]] = {}
        total = 0
        for f in frags:
            for link in f.links:
                total += 1
                key = link.url.lower().rstrip("/")
                if key not in index:
                    index[key] = (link, [])
                index[key][1].append(f.source)
        self._note_dedup("links", total - len(index))
        out: list[FieldValue[Link]] = []
        for link, sources in index.values():
            breakdown = compute_confidence(sources[0], agreeing_sources=len(set(sources)))
            out.append(self._make_value("links", link, sources[0],
                                        ExtractionMethod.DIRECT, breakdown.score, sources))
        return out

    def _resolve_skills(self, frags: list[NormalizedFragment]) -> list[FieldValue[Skill]]:
        index: dict[str, tuple[Skill, list[SourceType], bool]] = {}
        total = 0
        for f in frags:
            inferred = "skills" in f.inferred_fields
            for skill in f.skills:
                total += 1
                key = skill.name.lower()
                if key not in index:
                    index[key] = (skill, [], True)
                stored_skill, sources, all_inf = index[key]
                sources.append(f.source)
                index[key] = (stored_skill, sources, all_inf and inferred)
        self._note_dedup("skills", total - len(index))
        out: list[FieldValue[Skill]] = []
        for skill, sources, inferred in index.values():
            breakdown = compute_confidence(
                sources[0], agreeing_sources=len(set(sources)), inferred=inferred
            )
            method = ExtractionMethod.INFERRED if inferred else ExtractionMethod.NORMALIZED
            out.append(self._make_value("skills", skill, sources[0], method,
                                        breakdown.score, sources))
        return out

    def _resolve_location(self, frags: list[NormalizedFragment]) -> Optional[FieldValue[Location]]:
        contributions = [(f.source, f.location) for f in frags if f.location is not None]
        if not contributions:
            return None
        winner_source, winner_value = contributions[0]

        def _country(loc: Location) -> Optional[str]:
            return loc.country_code or (loc.raw.lower() if loc.raw else None)

        rejected = [(s, v) for s, v in contributions[1:] if _country(v) != _country(winner_value)]
        had_conflict = bool(rejected)
        agree = 1 + sum(1 for s, v in contributions[1:] if _country(v) == _country(winner_value))
        breakdown = compute_confidence(winner_source, agreeing_sources=agree, had_conflict=had_conflict)
        self._record_conflict("location", winner_value.raw, winner_source,
                              [(s, v.raw) for s, v in rejected], "highest_trust",
                              breakdown.explanation, had_conflict)
        agree_sources = [winner_source] + [s for s, v in contributions[1:]
                                           if _country(v) == _country(winner_value)]
        return self._make_value("location", winner_value, winner_source,
                                ExtractionMethod.NORMALIZED, breakdown.score, agree_sources)

    # ── structured merges ────────────────────────────────────────────────────
    def _resolve_experience(self, frags: list[NormalizedFragment]) -> list[FieldValue[Experience]]:
        groups: dict[str, tuple[Experience, list[SourceType]]] = {}
        total = 0
        for f in frags:
            for exp in f.experience:
                total += 1
                key = (exp.company or exp.title or f"exp{total}").strip().lower()
                if key not in groups:
                    groups[key] = (exp, [f.source])
                else:
                    merged = self._merge_experience(groups[key][0], exp)
                    groups[key] = (merged, groups[key][1] + [f.source])
        self._note_dedup("experience", total - len(groups))
        out: list[FieldValue[Experience]] = []
        for exp, sources in groups.values():
            breakdown = compute_confidence(sources[0], agreeing_sources=len(set(sources)))
            out.append(self._make_value("experience", exp, sources[0],
                                        ExtractionMethod.MERGED, breakdown.score, sources))
        return out

    def _resolve_education(self, frags: list[NormalizedFragment]) -> list[FieldValue[Education]]:
        groups: dict[str, tuple[Education, list[SourceType]]] = {}
        total = 0
        for f in frags:
            for ed in f.education:
                total += 1
                key = (ed.institution or ed.degree or f"edu{total}").strip().lower()
                if key not in groups:
                    groups[key] = (ed, [f.source])
                else:
                    merged = self._merge_education(groups[key][0], ed)
                    groups[key] = (merged, groups[key][1] + [f.source])
        self._note_dedup("education", total - len(groups))
        out: list[FieldValue[Education]] = []
        for ed, sources in groups.values():
            breakdown = compute_confidence(sources[0], agreeing_sources=len(set(sources)))
            out.append(self._make_value("education", ed, sources[0],
                                        ExtractionMethod.MERGED, breakdown.score, sources))
        return out

    @staticmethod
    def _merge_experience(primary: Experience, other: Experience) -> Experience:
        # Field-wise prefer the already-chosen (higher-trust) primary, filling gaps.
        return Experience(
            company=primary.company or other.company,
            title=primary.title or other.title,
            start_date=primary.start_date or other.start_date,
            end_date=primary.end_date or other.end_date,
            is_current=primary.is_current or other.is_current,
            description=primary.description or other.description,
        )

    @staticmethod
    def _merge_education(primary: Education, other: Education) -> Education:
        return Education(
            institution=primary.institution or other.institution,
            degree=primary.degree or other.degree,
            field_of_study=primary.field_of_study or other.field_of_study,
            start_date=primary.start_date or other.start_date,
            end_date=primary.end_date or other.end_date,
        )

    # ── shared helpers ───────────────────────────────────────────────────────
    def _make_value(
        self,
        field_name: str,
        value: Any,
        primary_source: SourceType,
        method: ExtractionMethod,
        confidence: float,
        contributions_sources: list[SourceType],
    ) -> FieldValue[Any]:
        self._merged_fields += 1
        provenance = [
            ProvenanceEntry(
                field=field_name,
                value=value if isinstance(value, (str, int, float)) else _summary(value),
                source=src,
                method=method if src == primary_source else ExtractionMethod.MERGED,
                timestamp=self.timestamp,
            )
            for src in dict.fromkeys(contributions_sources)  # dedupe, keep order
        ]
        return FieldValue(value=value, confidence=confidence, provenance=provenance)

    def _record_conflict(self, field_name, chosen, source, rejected, policy, explanation, had):
        if had and rejected:
            self.conflicts.append(
                FieldConflict(
                    field=field_name,
                    chosen_value=chosen,
                    chosen_source=source,
                    rejected=list(rejected),
                    policy=policy,
                    explanation=explanation,
                )
            )
            self.log.warning(
                _STAGE,
                f"Conflict on '{field_name}': kept {chosen!r} ({source.display_name}); "
                f"rejected {[r[1] for r in rejected]}",
            )

    def _note_dedup(self, field_name: str, removed: int) -> None:
        if removed <= 0:
            return
        attr = f"{field_name}_removed"
        if hasattr(self.dedup, attr):
            setattr(self.dedup, attr, getattr(self.dedup, attr) + removed)
        self.dedup.details.append(f"{field_name}: removed {removed} duplicate(s)")
        self.log.debug(_STAGE, f"Duplicate {field_name} removed ({removed})")

    @staticmethod
    def _agree_count(contributions, winner_value, idx: int = 1) -> int:
        count = 0
        for c in contributions:
            value = c[idx] if isinstance(c, tuple) and len(c) > idx else c
            if ConflictResolver._eq(value, winner_value):
                count += 1
        return count

    @staticmethod
    def _eq(a: Any, b: Any) -> bool:
        if isinstance(a, str) and isinstance(b, str):
            return a.strip().lower() == b.strip().lower()
        return a == b


def _summary(value: Any) -> str:
    """Compact, JSON-friendly provenance value for structured objects."""
    if isinstance(value, Skill):
        return value.name
    if isinstance(value, Link):
        return value.url
    if isinstance(value, Location):
        return value.raw or value.country_code or ""
    if isinstance(value, Experience):
        return " @ ".join(p for p in (value.title, value.company) if p)
    if isinstance(value, Education):
        return " - ".join(p for p in (value.degree, value.institution) if p)
    return str(value)
