"""Document text extraction.

Thin wrapper over PyMuPDF (`fitz`) that turns a PDF into plain text. A ``.txt``
fallback is supported so the resume adapter can be exercised end-to-end without
binary fixtures (and so corrupt PDFs degrade gracefully instead of crashing).
"""

from __future__ import annotations

from pathlib import Path
from typing import Optional


class DocumentParseError(Exception):
    """Raised when a document cannot be read at all (caller decides severity)."""


def extract_text(path: str | Path) -> Optional[str]:
    """Return the full text of a PDF or plain-text file.

    Returns ``None`` (rather than raising) when the file is missing or the
    content cannot be decoded, keeping the pipeline's no-crash contract intact.
    """
    p = Path(path)
    if not p.exists():
        return None

    suffix = p.suffix.lower()
    if suffix in {".txt", ".md"}:
        try:
            return p.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            return None

    # Default: treat as PDF via PyMuPDF.
    try:
        import fitz  # PyMuPDF; imported lazily so non-PDF runs don't need it
    except ImportError as exc:  # pragma: no cover - dependency guaranteed in prod
        raise DocumentParseError("PyMuPDF (fitz) is not installed") from exc

    try:
        with fitz.open(p) as doc:
            return "\n".join(page.get_text() for page in doc)
    except Exception:
        # Corrupt/encrypted/unsupported PDF -> let the adapter log + continue.
        return None
