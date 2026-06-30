"""Phone normalization to E.164 via the `phonenumbers` library.

Real candidate data has phones in every conceivable format ("+91 98765 43210",
"(415) 555-0132", "98765-43210"). We normalize everything to E.164 so phones
can be deduplicated and compared deterministically across sources.

Because a number may omit its country code, a configurable default region is
accepted. Anything we cannot confidently parse returns ``None`` (never raises).
"""

from __future__ import annotations

from typing import Optional

import phonenumbers

#: Region assumed when a number carries no country code. India is the default to
#: match the bundled sample data; override per call where the source implies one.
DEFAULT_REGION = "IN"


def normalize_phone(value: Optional[str], region: str = DEFAULT_REGION) -> Optional[str]:
    if not value:
        return None
    candidate = value.strip()
    try:
        parsed = phonenumbers.parse(candidate, None if candidate.startswith("+") else region)
    except phonenumbers.NumberParseException:
        return None
    if not phonenumbers.is_valid_number(parsed):
        return None
    return phonenumbers.format_number(parsed, phonenumbers.PhoneNumberFormat.E164)


def normalize_phones(values: list[str], region: str = DEFAULT_REGION) -> list[str]:
    """Normalize, drop invalid, and dedupe phones preserving first-seen order."""
    seen: set[str] = set()
    out: list[str] = []
    for raw in values:
        phone = normalize_phone(raw, region=region)
        if phone and phone not in seen:
            seen.add(phone)
            out.append(phone)
    return out
