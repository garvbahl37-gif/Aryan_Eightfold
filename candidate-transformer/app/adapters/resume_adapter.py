"""Resume adapter — extraction from unstructured PDF/TXT documents.

Resumes are free text, so this adapter is heuristic by nature. It is built to be
*robust over clever*: every extraction step is independent and best-effort, so a
résumé that confuses one heuristic (say, an oddly formatted skills section) still
yields name, emails, phones and links. A corrupt/empty document degrades to an
empty fragment rather than an exception.

Date-derived ``years_experience`` is flagged as an inferred field so the
confidence engine can discount it appropriately.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Optional

from app.adapters.base import SourceAdapter
from app.models.candidate import Education, Experience
from app.models.fragment import CandidateFragment
from app.models.provenance import SourceType
from app.normalizers.dates import normalize_date_range
from app.parser.pdf_parser import extract_text
from app.utils.text import collapse_ws, split_list

_EMAIL_RE = re.compile(r"[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}", re.IGNORECASE)
_PHONE_RE = re.compile(r"(?:\+?\d[\d\s\-().]{7,}\d)")
_URL_RE = re.compile(r"https?://[^\s,;]+", re.IGNORECASE)
# A month-year .. month-year/Present range, used to locate experience lines.
_DATE_RANGE_RE = re.compile(
    r"((?:[A-Za-z]{3,9}\.?\s+)?\d{4})\s*(?:-|–|—|to)\s*"
    r"((?:[A-Za-z]{3,9}\.?\s+)?\d{4}|present|current|now)",
    re.IGNORECASE,
)

_SECTION_KEYWORDS = {
    "skills": ("skills", "technical skills", "technologies", "tech stack"),
    "experience": ("experience", "work experience", "employment", "professional experience"),
    "education": ("education", "academic", "qualifications"),
}


class ResumeAdapter(SourceAdapter):
    source_type = SourceType.RESUME

    @classmethod
    def can_handle(cls, path: Path) -> bool:
        # Defer *.notes.txt to the recruiter-notes adapter.
        if [s.lower() for s in path.suffixes[-2:]] == [".notes", ".txt"]:
            return False
        return path.suffix.lower() in {".pdf", ".txt", ".md"}

    def parse(self) -> CandidateFragment:
        text = extract_text(self.path)
        fragment = self._empty_fragment()
        if not text or not text.strip():
            self.logger.warning(self.stage_name, "Resume empty or unreadable; skipping")
            return fragment

        self.logger.info(self.stage_name, "Parsed successfully")
        lines = [ln.strip() for ln in text.splitlines()]
        non_empty = [ln for ln in lines if ln]

        fragment.emails = self._unique(_EMAIL_RE.findall(text))
        fragment.phones = self._clean_phones(_PHONE_RE.findall(text))
        fragment.links = self._unique(_URL_RE.findall(text))
        fragment.full_name = self._extract_name(non_empty)
        fragment.headline = self._extract_headline(non_empty)

        sections = self._split_sections(lines)
        fragment.skills = self._extract_skills(sections.get("skills", []))
        fragment.experience = self._extract_experience(sections.get("experience", []))
        fragment.education = self._extract_education(sections.get("education", []))

        years = self._infer_years(fragment.experience)
        if years is not None:
            fragment.years_experience = years
            fragment.inferred_fields.add("years_experience")

        return fragment

    # ── field extractors ─────────────────────────────────────────────────────
    def _extract_name(self, lines: list[str]) -> Optional[str]:
        # Heuristic: the name is usually the first short line that is not contact
        # info and not all-uppercase section noise.
        for line in lines[:5]:
            if "@" in line or _URL_RE.search(line) or _PHONE_RE.search(line):
                continue
            words = line.split()
            if 1 < len(words) <= 4 and all(w[0].isalpha() for w in words if w):
                return collapse_ws(line)
        return collapse_ws(lines[0]) if lines else None

    def _extract_headline(self, lines: list[str]) -> Optional[str]:
        # The line right after the name often holds a role/title.
        for line in lines[1:4]:
            low = line.lower()
            if "@" in line or _URL_RE.search(line):
                continue
            if any(k in low for k in ("engineer", "developer", "manager", "scientist",
                                      "designer", "analyst", "architect", "lead")):
                return collapse_ws(line)
        return None

    def _extract_skills(self, section: list[str]) -> list[str]:
        skills: list[str] = []
        for line in section:
            # Strip an optional "Languages:" style prefix before splitting.
            payload = line.split(":", 1)[1] if ":" in line and len(line.split(":", 1)[0]) < 30 else line
            skills.extend(split_list(payload))
        return self._unique(skills)

    def _extract_experience(self, section: list[str]) -> list[Experience]:
        entries: list[Experience] = []
        for line in section:
            match = _DATE_RANGE_RE.search(line)
            if not match:
                continue
            start, end, is_current = normalize_date_range(match.group(0))
            # Text before the date range typically holds "Title, Company" /
            # "Company - Title". Split on common separators and assign by order.
            head = collapse_ws(line[: match.start()].strip(" -–—|,"))
            title, company = self._split_title_company(head)
            entries.append(
                Experience(
                    company=company,
                    title=title,
                    start_date=start,
                    end_date=end,
                    is_current=is_current,
                )
            )
        return entries

    def _extract_education(self, section: list[str]) -> list[Education]:
        entries: list[Education] = []
        for line in section:
            if not line:
                continue
            low = line.lower()
            if not any(k in low for k in ("university", "college", "institute", "school",
                                          "b.tech", "bachelor", "master", "phd", "b.sc", "m.sc")):
                continue
            _, _, _ = normalize_date_range(line)
            parts = [p.strip() for p in re.split(r"[,|–—-]", line) if p.strip()]
            degree = next((p for p in parts if any(d in p.lower() for d in
                          ("bachelor", "master", "b.tech", "m.tech", "phd", "b.sc", "m.sc"))), None)
            institution = next((p for p in parts if any(d in p.lower() for d in
                               ("university", "college", "institute", "school"))), None)
            entries.append(Education(institution=institution, degree=degree))
        return entries

    def _infer_years(self, experience: list[Experience]) -> Optional[float]:
        """Estimate total years of experience from the parsed date ranges.

        Spans the earliest start to the latest end (or today, for current roles).
        Marked inferred by the caller so the confidence engine discounts it.
        """
        starts = [e.start_date for e in experience if e.start_date]
        if not starts:
            return None
        earliest = min(starts)
        ey, em = int(earliest[:4]), int(earliest[5:7])

        ends = [e.end_date for e in experience if e.end_date]
        if any(e.is_current for e in experience) or not ends:
            from datetime import date

            today = date.today()
            ly, lm = today.year, today.month
        else:
            latest = max(ends)
            ly, lm = int(latest[:4]), int(latest[5:7])

        months = (ly - ey) * 12 + (lm - em)
        years = round(months / 12, 1)
        return years if years > 0 else None

    # ── helpers ──────────────────────────────────────────────────────────────
    def _split_sections(self, lines: list[str]) -> dict[str, list[str]]:
        """Bucket lines under the section header that precedes them."""
        sections: dict[str, list[str]] = {}
        current: Optional[str] = None
        for line in lines:
            header = self._match_header(line)
            if header is not None:
                current = header
                sections.setdefault(current, [])
                continue
            if current is not None and line:
                sections[current].append(line)
        return sections

    def _match_header(self, line: str) -> Optional[str]:
        low = line.strip().lower().rstrip(":")
        if len(low) > 40:
            return None
        for section, keywords in _SECTION_KEYWORDS.items():
            if low in keywords:
                return section
        return None

    @staticmethod
    def _split_title_company(head: Optional[str]) -> tuple[Optional[str], Optional[str]]:
        if not head:
            return None, None
        parts = [
            p.strip()
            for p in re.split(r"\s*[,|]\s*|\s+(?:at|@)\s+|\s+[-–—]\s+", head)
            if p.strip()
        ]
        if len(parts) >= 2:
            return parts[0], parts[1]
        return parts[0], None

    def _clean_phones(self, raw: list[str]) -> list[str]:
        # Drop fragments that are clearly years/IDs, keep plausible phone runs.
        out = []
        for r in raw:
            digits = sum(ch.isdigit() for ch in r)
            # Require >=10 digits to avoid catching year ranges like "2014 - 2018".
            if 10 <= digits <= 15:
                out.append(r.strip())
        return self._unique(out)

    @staticmethod
    def _unique(values: list[str]) -> list[str]:
        seen: set[str] = set()
        out: list[str] = []
        for v in values:
            key = v.strip().lower()
            if key and key not in seen:
                seen.add(key)
                out.append(v.strip())
        return out
