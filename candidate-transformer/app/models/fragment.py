"""Fragments — the only thing adapters are allowed to emit.

A *fragment* is a partial, single-source view of a candidate. Adapters extract
raw values into a :class:`CandidateFragment`; the canonical mapper then runs the
normalizers to produce a :class:`NormalizedFragment`. Only after that does the
merge engine combine fragments into a :class:`~app.models.candidate.Candidate`.

This staging keeps responsibilities clean: adapters know nothing about
normalization, merging, confidence or projection.
"""

from __future__ import annotations

from typing import Any, Optional

from pydantic import BaseModel, Field

from app.models.candidate import Education, Experience, Link, Location, Skill
from app.models.provenance import SourceType


class CandidateFragment(BaseModel):
    """Raw, single-source extraction. Strings are intentionally un-normalized."""

    source: SourceType
    source_ref: Optional[str] = None  # filename / identifier for traceability

    full_name: Optional[str] = None
    emails: list[str] = Field(default_factory=list)
    phones: list[str] = Field(default_factory=list)
    location: Optional[str] = None          # raw location string
    links: list[str] = Field(default_factory=list)  # raw URLs
    headline: Optional[str] = None
    years_experience: Optional[float] = None
    skills: list[str] = Field(default_factory=list)  # raw surface forms
    experience: list[Experience] = Field(default_factory=list)
    education: list[Education] = Field(default_factory=list)

    #: Anything source-specific that does not map onto the canonical fields yet.
    extra: dict[str, Any] = Field(default_factory=dict)

    #: Fields the adapter *derived* rather than read verbatim (e.g. years from
    #: a date range). Carried through so the confidence engine can apply the
    #: inference penalty precisely.
    inferred_fields: set[str] = Field(default_factory=set)

    def is_empty(self) -> bool:
        """True when extraction yielded nothing usable (drop it before merging)."""
        return not any(
            (
                self.full_name,
                self.emails,
                self.phones,
                self.location,
                self.links,
                self.headline,
                self.years_experience is not None,
                self.skills,
                self.experience,
                self.education,
            )
        )


class NormalizedFragment(BaseModel):
    """A fragment after the normalizers have run. Ready for merging."""

    source: SourceType
    source_ref: Optional[str] = None

    full_name: Optional[str] = None
    emails: list[str] = Field(default_factory=list)            # lowercased, deduped
    phones: list[str] = Field(default_factory=list)            # E.164
    location: Optional[Location] = None
    links: list[Link] = Field(default_factory=list)
    headline: Optional[str] = None
    years_experience: Optional[float] = None
    skills: list[Skill] = Field(default_factory=list)          # canonicalized
    experience: list[Experience] = Field(default_factory=list)  # dates -> YYYY-MM
    education: list[Education] = Field(default_factory=list)

    inferred_fields: set[str] = Field(default_factory=set)
