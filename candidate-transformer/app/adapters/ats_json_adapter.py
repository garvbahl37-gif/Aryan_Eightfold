"""ATS JSON adapter — structured candidate exports from an applicant tracking system.

ATS exports are already well-structured, so extraction is mostly a field-name
mapping exercise. The adapter is defensive about shape (missing keys, scalar vs
list) because no two ATS vendors agree on a schema.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from app.adapters.base import SourceAdapter
from app.models.candidate import Education, Experience
from app.models.fragment import CandidateFragment
from app.models.provenance import SourceType
from app.utils.text import collapse_ws


class AtsJsonAdapter(SourceAdapter):
    source_type = SourceType.ATS_JSON

    @classmethod
    def can_handle(cls, path: Path) -> bool:
        if path.suffix.lower() != ".json":
            return False
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            return False
        # Distinguish from a GitHub profile JSON by absence of GitHub markers.
        return isinstance(data, dict) and "login" not in data

    def parse(self) -> CandidateFragment:
        fragment = self._empty_fragment()
        try:
            data = json.loads(self.path.read_text(encoding="utf-8"))
        except Exception as exc:
            self.logger.warning(self.stage_name, f"Invalid JSON: {exc}")
            return fragment
        if not isinstance(data, dict):
            self.logger.warning(self.stage_name, "Expected a JSON object")
            return fragment

        self.logger.info(self.stage_name, "Parsed ATS record")
        fragment.full_name = collapse_ws(data.get("full_name") or data.get("name"))
        fragment.emails = self._as_list(data.get("emails") or data.get("email"))
        fragment.phones = self._as_list(data.get("phones") or data.get("phone"))
        fragment.location = collapse_ws(data.get("location"))
        fragment.headline = collapse_ws(data.get("headline") or data.get("title"))
        fragment.skills = self._as_list(data.get("skills"))
        fragment.links = self._as_list(data.get("links") or data.get("urls"))

        yoe = data.get("years_experience")
        if isinstance(yoe, (int, float)):
            fragment.years_experience = float(yoe)

        fragment.experience = [
            Experience(
                company=collapse_ws(e.get("company")),
                title=collapse_ws(e.get("title")),
                start_date=e.get("start_date"),
                end_date=e.get("end_date"),
                is_current=bool(e.get("is_current", False)),
            )
            for e in data.get("experience", [])
            if isinstance(e, dict)
        ]
        fragment.education = [
            Education(
                institution=collapse_ws(ed.get("institution")),
                degree=collapse_ws(ed.get("degree")),
                field_of_study=collapse_ws(ed.get("field_of_study")),
            )
            for ed in data.get("education", [])
            if isinstance(ed, dict)
        ]
        return fragment

    @staticmethod
    def _as_list(value: Any) -> list[str]:
        if value is None:
            return []
        if isinstance(value, str):
            return [value.strip()] if value.strip() else []
        if isinstance(value, list):
            return [str(v).strip() for v in value if str(v).strip()]
        return [str(value)]
