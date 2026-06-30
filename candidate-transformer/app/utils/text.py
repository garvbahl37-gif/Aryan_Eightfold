"""Small, pure text helpers shared across normalizers and adapters."""

from __future__ import annotations

import re
from typing import Optional

_WS_RE = re.compile(r"\s+")


def collapse_ws(value: Optional[str]) -> Optional[str]:
    """Trim and collapse internal whitespace; return None for empty input."""
    if value is None:
        return None
    cleaned = _WS_RE.sub(" ", value).strip()
    return cleaned or None


def is_blank(value: Optional[str]) -> bool:
    return value is None or not value.strip()


def title_case(value: Optional[str]) -> Optional[str]:
    cleaned = collapse_ws(value)
    if cleaned is None:
        return None
    # Preserve already-uppercase acronyms (e.g. "USA") but title-case words.
    return " ".join(w if w.isupper() and len(w) <= 3 else w.capitalize() for w in cleaned.split())


def split_list(value: Optional[str], *, seps: str = ",;|/") -> list[str]:
    """Split a delimited string into trimmed, non-empty tokens."""
    if is_blank(value):
        return []
    pattern = f"[{re.escape(seps)}]"
    parts = re.split(pattern, value)  # type: ignore[arg-type]
    return [p.strip() for p in parts if p and p.strip()]
