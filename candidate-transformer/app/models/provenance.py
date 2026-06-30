"""Provenance primitives and source-trust configuration.

Provenance is the backbone of explainability in this system: every value that
lands in the canonical record carries a record of *where* it came from and *how*
it was derived. Confidence scoring and conflict resolution both read from the
trust weights defined here, so this module is intentionally the single source of
truth for "how much do we trust source X".
"""

from __future__ import annotations

from enum import Enum
from typing import Any, Optional

from pydantic import BaseModel, Field


class SourceType(str, Enum):
    """Enumerates every heterogeneous input the platform understands.

    The string values are stable identifiers used in config files, logs and
    serialized provenance, so they must not be renamed lightly.
    """

    RESUME = "resume"
    RECRUITER_CSV = "recruiter_csv"
    ATS_JSON = "ats_json"
    GITHUB = "github"
    RECRUITER_NOTES = "recruiter_notes"
    UNKNOWN = "unknown"

    @property
    def display_name(self) -> str:
        return _DISPLAY_NAMES.get(self, self.value)


_DISPLAY_NAMES: dict[SourceType, str] = {
    SourceType.RESUME: "Resume",
    SourceType.RECRUITER_CSV: "Recruiter CSV",
    SourceType.ATS_JSON: "ATS JSON",
    SourceType.GITHUB: "GitHub",
    SourceType.RECRUITER_NOTES: "Recruiter Notes",
    SourceType.UNKNOWN: "Unknown",
}


class ExtractionMethod(str, Enum):
    """How a value was obtained, used as an input to the confidence engine."""

    DIRECT = "direct_extraction"   # value read verbatim from a structured field
    PARSED = "parsed"              # value extracted from free text / a document
    NORMALIZED = "normalized"      # value reshaped by a normalizer
    INFERRED = "inferred"          # value derived/guessed (e.g. years from dates)
    MERGED = "merged"              # value produced by combining multiple sources


# ── Source trust configuration ───────────────────────────────────────────────
#
# These two tables are the *only* place source trust is encoded. Everything
# downstream (confidence engine, conflict resolver) reads from them, so tuning
# trust is a one-line change with no behavioural surprises.

#: Base confidence each source contributes to a field, on a 0..1 scale.
SOURCE_BASE_CONFIDENCE: dict[SourceType, float] = {
    SourceType.RESUME: 0.90,
    SourceType.RECRUITER_CSV: 0.85,
    SourceType.ATS_JSON: 0.80,
    SourceType.GITHUB: 0.75,
    SourceType.RECRUITER_NOTES: 0.60,
    SourceType.UNKNOWN: 0.50,
}

#: Conflict-resolution priority. Lower number == higher priority (wins ties).
SOURCE_PRIORITY: dict[SourceType, int] = {
    SourceType.RESUME: 0,
    SourceType.RECRUITER_CSV: 1,
    SourceType.ATS_JSON: 2,
    SourceType.GITHUB: 3,
    SourceType.RECRUITER_NOTES: 4,
    SourceType.UNKNOWN: 9,
}


def source_base_confidence(source: SourceType) -> float:
    return SOURCE_BASE_CONFIDENCE.get(source, SOURCE_BASE_CONFIDENCE[SourceType.UNKNOWN])


def source_priority(source: SourceType) -> int:
    return SOURCE_PRIORITY.get(source, SOURCE_PRIORITY[SourceType.UNKNOWN])


class ProvenanceEntry(BaseModel):
    """A single, immutable statement of where one value came from."""

    field: str
    value: Any
    source: SourceType
    method: ExtractionMethod
    timestamp: Optional[str] = Field(
        default=None,
        description="ISO-8601 capture time; optional so the engine stays deterministic in tests.",
    )

    model_config = {"frozen": True}

    def __str__(self) -> str:  # pragma: no cover - cosmetic
        return f"{self.field}={self.value!r} via {self.source.display_name}/{self.method.value}"
