"""Recruiter notes adapter — lowest-trust free-text source.

Recruiter notes are unstructured shorthand ("Spoke to Priya, +91 98765 43210,
strong in Python & Kafka, ~6 yrs, based in Bangalore"). We salvage contact
details and skill mentions with regex/keyword matching. Everything here is
parsed (not authoritative), which combined with the low source trust weight
keeps these values from overriding better sources during conflict resolution.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Optional

from app.adapters.base import SourceAdapter
from app.models.fragment import CandidateFragment
from app.models.provenance import SourceType
from app.normalizers.skills import _SKILL_CATALOG  # reuse the curated vocabulary
from app.parser.pdf_parser import extract_text
from app.utils.text import collapse_ws

_EMAIL_RE = re.compile(r"[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}", re.IGNORECASE)
_PHONE_RE = re.compile(r"(?:\+?\d[\d\s\-().]{7,}\d)")
_YEARS_RE = re.compile(r"(?:~|approx\.?\s*)?(\d{1,2}(?:\.\d)?)\s*\+?\s*(?:years|yrs|yoe)", re.IGNORECASE)
_LOCATION_RE = re.compile(r"(?:based in|located in|from)\s+([A-Z][A-Za-z .,'-]+)", re.IGNORECASE)

# Build a flat keyword set from the skill catalog for mention detection.
_SKILL_KEYWORDS = {
    alias.lower(): canonical
    for canonical, (_cat, aliases) in _SKILL_CATALOG.items()
    for alias in (*aliases, canonical)
}


class RecruiterNotesAdapter(SourceAdapter):
    source_type = SourceType.RECRUITER_NOTES

    @classmethod
    def can_handle(cls, path: Path) -> bool:
        # Notes share the .txt extension with résumés; detection prefers the
        # explicit CLI flag. As a heuristic, treat *.notes.txt as notes.
        return path.suffixes[-2:] == [".notes", ".txt"]

    def parse(self) -> CandidateFragment:
        fragment = self._empty_fragment()
        text = extract_text(self.path)
        if not text or not text.strip():
            self.logger.warning(self.stage_name, "Notes empty or unreadable; skipping")
            return fragment

        self.logger.info(self.stage_name, "Parsed recruiter notes")
        fragment.emails = list(dict.fromkeys(_EMAIL_RE.findall(text)))
        fragment.phones = self._plausible_phones(_PHONE_RE.findall(text))

        loc = _LOCATION_RE.search(text)
        if loc:
            fragment.location = collapse_ws(loc.group(1)).rstrip(".")

        years = _YEARS_RE.search(text)
        if years:
            fragment.years_experience = float(years.group(1))
            fragment.inferred_fields.add("years_experience")

        fragment.skills = self._mentioned_skills(text)
        if fragment.skills:
            fragment.inferred_fields.add("skills")
        return fragment

    def _mentioned_skills(self, text: str) -> list[str]:
        low = f" {text.lower()} "
        found: list[str] = []
        seen: set[str] = set()
        for alias, canonical in _SKILL_KEYWORDS.items():
            # word-boundary-ish match to avoid 'go' matching 'good'
            if re.search(rf"(?<![a-z]){re.escape(alias)}(?![a-z])", low) and canonical not in seen:
                seen.add(canonical)
                found.append(canonical)
        return found

    @staticmethod
    def _plausible_phones(raw: list[str]) -> list[str]:
        out: list[str] = []
        for r in raw:
            digits = sum(ch.isdigit() for ch in r)
            if 8 <= digits <= 15:
                out.append(r.strip())
        return list(dict.fromkeys(out))
