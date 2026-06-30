"""Canonical mapping: raw fragment -> normalized fragment.

This is the single place the normalizers are wired together. It takes the
loosely-typed, source-shaped :class:`CandidateFragment` and produces a clean,
canonically-typed :class:`NormalizedFragment` ready for merging. Keeping this
orchestration separate from both the adapters (which only extract) and the merge
engine (which only combines) preserves the single-responsibility boundary.
"""

from __future__ import annotations

from typing import Optional

from app.models.candidate import Experience, Link
from app.models.fragment import CandidateFragment, NormalizedFragment
from app.normalizers.dates import normalize_year_month
from app.normalizers.email import normalize_emails
from app.normalizers.location import normalize_location
from app.normalizers.phone import normalize_phones
from app.normalizers.skills import canonicalize_skills
from app.utils.logging import PipelineLogger
from app.utils.text import collapse_ws

_STAGE = "Normalizer"

# Map a known link host to a link "kind" for light classification.
_LINK_KINDS = {
    "github.com": "github",
    "linkedin.com": "linkedin",
    "gitlab.com": "gitlab",
    "twitter.com": "twitter",
    "x.com": "twitter",
}


def _classify_link(url: str) -> Link:
    host = url.lower()
    for needle, kind in _LINK_KINDS.items():
        if needle in host:
            return Link(url=url, kind=kind)
    return Link(url=url, kind="portfolio")


def _normalize_experience(items: list[Experience]) -> list[Experience]:
    out: list[Experience] = []
    for exp in items:
        out.append(
            Experience(
                company=collapse_ws(exp.company),
                title=collapse_ws(exp.title),
                start_date=normalize_year_month(exp.start_date) if exp.start_date else exp.start_date,
                end_date=normalize_year_month(exp.end_date) if exp.end_date else exp.end_date,
                is_current=exp.is_current,
                description=collapse_ws(exp.description),
            )
        )
    return out


def normalize_fragment(
    fragment: CandidateFragment,
    logger: Optional[PipelineLogger] = None,
    *,
    default_region: str = "IN",
) -> NormalizedFragment:
    log = logger or PipelineLogger(echo=False)

    emails = normalize_emails(fragment.emails)
    phones = normalize_phones(fragment.phones, region=default_region)
    skills = canonicalize_skills(fragment.skills)
    location = normalize_location(fragment.location)
    links = [_classify_link(u) for u in fragment.links if u and u.strip()]

    # Emit a couple of representative, spec-style log lines.
    if fragment.phones and phones:
        log.info(_STAGE, f"Phone normalized ({fragment.source.display_name})")
    dropped = len(fragment.emails) - len(emails)
    if dropped > 0:
        log.debug(_STAGE, f"Dropped {dropped} invalid/duplicate email(s)")

    return NormalizedFragment(
        source=fragment.source,
        source_ref=fragment.source_ref,
        full_name=collapse_ws(fragment.full_name),
        emails=emails,
        phones=phones,
        location=location,
        links=links,
        headline=collapse_ws(fragment.headline),
        years_experience=fragment.years_experience,
        skills=skills,
        experience=_normalize_experience(fragment.experience),
        education=fragment.education,
        inferred_fields=set(fragment.inferred_fields),
    )
