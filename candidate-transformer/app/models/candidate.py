"""The canonical candidate model.

This is the *one* trustworthy internal representation. Adapters never produce it
directly; they emit fragments (see :mod:`app.models.fragment`) which the merge
engine folds into this shape. Every scalar/list element is wrapped in a
:class:`FieldValue` so the value travels together with its confidence and full
provenance trail — explainability is structural, not bolted on afterwards.
"""

from __future__ import annotations

from typing import Any, Generic, Optional, TypeVar

from pydantic import BaseModel, Field

from app.models.provenance import ProvenanceEntry

T = TypeVar("T")


class FieldValue(BaseModel, Generic[T]):
    """A resolved value plus its confidence and the provenance that justifies it.

    Using a generic keeps static typing honest (``FieldValue[str]`` vs
    ``FieldValue[Experience]``) while the runtime payload stays uniform.
    """

    value: T
    confidence: float = Field(ge=0.0, le=1.0)
    provenance: list[ProvenanceEntry] = Field(default_factory=list)

    @property
    def sources(self) -> list[str]:
        return [p.source.display_name for p in self.provenance]


# ── Structured value objects ─────────────────────────────────────────────────


class Location(BaseModel):
    raw: Optional[str] = None
    city: Optional[str] = None
    region: Optional[str] = None
    country_code: Optional[str] = None   # ISO-3166 alpha-2
    country_name: Optional[str] = None


class Link(BaseModel):
    url: str
    kind: Optional[str] = None  # github | linkedin | portfolio | other


class Skill(BaseModel):
    name: str                    # canonical display name, e.g. "JavaScript"
    category: Optional[str] = None
    raw: Optional[str] = None    # original surface form, kept for traceability


class Experience(BaseModel):
    company: Optional[str] = None
    title: Optional[str] = None
    start_date: Optional[str] = None  # normalized to YYYY-MM
    end_date: Optional[str] = None    # normalized to YYYY-MM or None if current
    is_current: bool = False
    description: Optional[str] = None


class Education(BaseModel):
    institution: Optional[str] = None
    degree: Optional[str] = None
    field_of_study: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None


# ── The canonical record ─────────────────────────────────────────────────────


class Candidate(BaseModel):
    """The merged, normalized, fully-attributed candidate profile."""

    candidate_id: str

    full_name: Optional[FieldValue[str]] = None
    emails: list[FieldValue[str]] = Field(default_factory=list)
    phones: list[FieldValue[str]] = Field(default_factory=list)
    location: Optional[FieldValue[Location]] = None
    links: list[FieldValue[Link]] = Field(default_factory=list)
    headline: Optional[FieldValue[str]] = None
    years_experience: Optional[FieldValue[float]] = None
    skills: list[FieldValue[Skill]] = Field(default_factory=list)
    experience: list[FieldValue[Experience]] = Field(default_factory=list)
    education: list[FieldValue[Education]] = Field(default_factory=list)

    #: Flat, append-only ledger of every provenance entry across all fields.
    provenance: list[ProvenanceEntry] = Field(default_factory=list)
    #: Aggregate 0..1 confidence over the populated fields.
    overall_confidence: float = 0.0

    def all_field_values(self) -> list[FieldValue[Any]]:
        """Flatten every populated FieldValue for aggregate scoring/reporting."""
        out: list[FieldValue[Any]] = []
        for scalar in (self.full_name, self.location, self.headline, self.years_experience):
            if scalar is not None:
                out.append(scalar)
        for collection in (
            self.emails,
            self.phones,
            self.links,
            self.skills,
            self.experience,
            self.education,
        ):
            out.extend(collection)
        return out
