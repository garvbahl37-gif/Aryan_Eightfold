"""Recruiter CSV adapter.

Recruiter spreadsheets are structured but messy: inconsistent column names,
multiple values crammed into one cell, stray whitespace. This adapter reads the
first data row (one candidate per file in the canonical workflow) via pandas and
maps a flexible set of column aliases onto fragment fields.
"""

from __future__ import annotations

from pathlib import Path
from typing import Optional

import pandas as pd

from app.adapters.base import SourceAdapter
from app.models.candidate import Experience
from app.models.fragment import CandidateFragment
from app.models.provenance import SourceType
from app.utils.text import collapse_ws, split_list

# Map canonical fragment fields to the column names recruiters actually use.
_COLUMN_ALIASES: dict[str, tuple[str, ...]] = {
    "full_name": ("full_name", "name", "candidate", "candidate_name"),
    "emails": ("email", "emails", "email_address", "e-mail"),
    "phones": ("phone", "phones", "mobile", "contact", "phone_number"),
    "location": ("location", "city", "address", "based_in"),
    "headline": ("headline", "title", "current_role", "designation"),
    "years_experience": ("years_experience", "experience", "yoe", "total_experience"),
    "skills": ("skills", "skillset", "tech_stack", "technologies"),
    "company": ("company", "current_company", "employer"),
    "linkedin": ("linkedin", "linkedin_url"),
    "github": ("github", "github_url"),
}


class CsvAdapter(SourceAdapter):
    source_type = SourceType.RECRUITER_CSV

    @classmethod
    def can_handle(cls, path: Path) -> bool:
        return path.suffix.lower() == ".csv"

    def parse(self) -> CandidateFragment:
        try:
            df = pd.read_csv(self.path, dtype=str, keep_default_na=False)
        except Exception as exc:  # malformed CSV -> warn + empty fragment
            self.logger.warning(self.stage_name, f"Could not read CSV: {exc}")
            return self._empty_fragment()

        if df.empty:
            self.logger.warning(self.stage_name, "CSV has no data rows")
            return self._empty_fragment()

        # Normalize headers for tolerant lookup.
        df.columns = [str(c).strip().lower() for c in df.columns]
        row = df.iloc[0]
        self.logger.info(self.stage_name, f"Loaded 1 candidate from {self.path.name}")

        fragment = self._empty_fragment()
        fragment.full_name = self._get(row, "full_name")
        fragment.emails = split_list(self._get(row, "emails"))
        fragment.phones = split_list(self._get(row, "phones"))
        fragment.location = self._get(row, "location")
        fragment.headline = self._get(row, "headline")
        fragment.skills = split_list(self._get(row, "skills"))

        fragment.years_experience = self._get_float(row, "years_experience")

        links = [self._get(row, "linkedin"), self._get(row, "github")]
        fragment.links = [u for u in links if u]

        company = self._get(row, "company")
        if company:
            fragment.experience = [Experience(company=company, title=fragment.headline)]

        return fragment

    # ── helpers ──────────────────────────────────────────────────────────────
    def _get(self, row: "pd.Series", field: str) -> Optional[str]:
        for col in _COLUMN_ALIASES.get(field, ()):  # first matching alias wins
            if col in row.index:
                return collapse_ws(str(row[col]))
        return None

    def _get_float(self, row: "pd.Series", field: str) -> Optional[float]:
        raw = self._get(row, field)
        if not raw:
            return None
        # Tolerate "5 years", "5.5", "5+".
        digits = "".join(ch for ch in raw if ch.isdigit() or ch == ".")
        try:
            return float(digits) if digits else None
        except ValueError:
            self.logger.warning(self.stage_name, f"Unparseable experience value: {raw!r}")
            return None
