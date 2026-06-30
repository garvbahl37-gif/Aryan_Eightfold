"""GitHub adapter — derives signal from a (locally cached) GitHub profile JSON.

To honour the "no network, no database" constraint, this adapter reads a JSON
snapshot of the GitHub API response (``users/{login}`` plus an optional
``repos`` array) from disk. It demonstrates a source where most fields are
*inferred* (skills from repo languages, headline from bio), which the confidence
engine then discounts relative to a resume.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from app.adapters.base import SourceAdapter
from app.models.fragment import CandidateFragment
from app.models.provenance import SourceType
from app.utils.text import collapse_ws


class GithubAdapter(SourceAdapter):
    source_type = SourceType.GITHUB

    @classmethod
    def can_handle(cls, path: Path) -> bool:
        if path.suffix.lower() != ".json":
            return False
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            return False
        return isinstance(data, dict) and "login" in data

    def parse(self) -> CandidateFragment:
        fragment = self._empty_fragment()
        try:
            data = json.loads(self.path.read_text(encoding="utf-8"))
        except Exception as exc:
            self.logger.warning(self.stage_name, f"Invalid JSON: {exc}")
            return fragment

        self.logger.info(self.stage_name, f"Parsed GitHub profile @{data.get('login')}")
        fragment.full_name = collapse_ws(data.get("name"))
        if data.get("email"):
            fragment.emails = [str(data["email"]).strip()]
        fragment.location = collapse_ws(data.get("location"))

        # bio -> headline, blog/html_url -> links (all soft signals -> inferred)
        if data.get("bio"):
            fragment.headline = collapse_ws(data["bio"])
            fragment.inferred_fields.add("headline")
        links = [data.get("blog"), data.get("html_url")]
        fragment.links = [str(u).strip() for u in links if u]

        # Languages across repos become skills (clearly inferred).
        skills = self._skills_from_repos(data.get("repos", []))
        if skills:
            fragment.skills = skills
            fragment.inferred_fields.add("skills")

        return fragment

    @staticmethod
    def _skills_from_repos(repos: Any) -> list[str]:
        if not isinstance(repos, list):
            return []
        seen: set[str] = set()
        out: list[str] = []
        for repo in repos:
            lang = repo.get("language") if isinstance(repo, dict) else None
            if lang and lang.lower() not in seen:
                seen.add(lang.lower())
                out.append(lang)
        return out
