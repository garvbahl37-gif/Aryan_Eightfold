"""Date normalization to ``YYYY-MM`` using `dateparser`.

Sources express dates wildly differently: "Jan 2021", "2021-01", "01/2021",
"March 2020 - Present". We collapse all of them to a stable ``YYYY-MM`` string
(or ``None``) so experience/education ranges sort and compare deterministically.
"""

from __future__ import annotations

import re
from typing import Optional, Tuple

import dateparser

#: Tokens that mean "this role is ongoing".
_CURRENT_TOKENS = {"present", "current", "now", "ongoing", "till date", "to date"}

# dateparser is powerful but slow on long strings; restrict it to date-like
# fragments and pin settings for determinism (no relative "today" drift).
_PARSER_SETTINGS = {
    "PREFER_DAY_OF_MONTH": "first",
    "RETURN_AS_TIMEZONE_AWARE": False,
}

_RANGE_SPLIT_RE = re.compile(r"\s*(?:-|–|—|to|until)\s*", re.IGNORECASE)


def normalize_year_month(value: Optional[str]) -> Optional[str]:
    """Parse a single date-ish string into ``YYYY-MM``; ``None`` if unparseable."""
    if not value:
        return None
    text = value.strip()
    if not text or text.lower() in _CURRENT_TOKENS:
        return None
    parsed = dateparser.parse(text, settings=_PARSER_SETTINGS)
    if parsed is None:
        return None
    return f"{parsed.year:04d}-{parsed.month:02d}"


def normalize_date_range(value: Optional[str]) -> Tuple[Optional[str], Optional[str], bool]:
    """Parse a range like "Jan 2020 - Present".

    Returns ``(start, end, is_current)`` where ``start``/``end`` are ``YYYY-MM``
    or ``None`` and ``is_current`` flags an open-ended (present) end date.
    """
    if not value:
        return None, None, False
    text = value.strip()
    if not text:
        return None, None, False

    parts = _RANGE_SPLIT_RE.split(text, maxsplit=1)
    if len(parts) == 2:
        start_raw, end_raw = parts[0], parts[1]
    else:
        start_raw, end_raw = parts[0], ""

    is_current = end_raw.strip().lower() in _CURRENT_TOKENS
    start = normalize_year_month(start_raw)
    end = None if is_current else normalize_year_month(end_raw)
    return start, end, is_current
