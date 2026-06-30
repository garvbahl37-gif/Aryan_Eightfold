"""Email normalization: lowercase, trim, validate shape, dedupe (order-stable)."""

from __future__ import annotations

import re
from typing import Optional

# Pragmatic RFC-5322-lite check. We intentionally do not attempt full RFC
# compliance — the goal is to reject obvious garbage while accepting the
# real-world addresses recruiters actually paste.
_EMAIL_RE = re.compile(r"^[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}$", re.IGNORECASE)


def normalize_email(value: Optional[str]) -> Optional[str]:
    """Return a clean lowercase email, or ``None`` if it is not a valid address."""
    if not value:
        return None
    cleaned = value.strip().lower()
    # Strip surrounding angle brackets first, then a leading "mailto:" — both are
    # common in pasted text and parsed documents (e.g. "<mailto:a@b.com>").
    cleaned = cleaned.strip("<> ").removeprefix("mailto:").strip()
    if not _EMAIL_RE.match(cleaned):
        return None
    return cleaned


def normalize_emails(values: list[str]) -> list[str]:
    """Normalize a list of emails: clean, drop invalid, dedupe preserving order."""
    seen: set[str] = set()
    out: list[str] = []
    for raw in values:
        email = normalize_email(raw)
        if email and email not in seen:
            seen.add(email)
            out.append(email)
    return out
