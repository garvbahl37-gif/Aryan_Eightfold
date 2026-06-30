"""Location normalization to a structured object with an ISO-3166 alpha-2 code.

Free-form location strings ("Bangalore, India", "San Francisco, CA, USA",
"Remote - Germany") are parsed into city / region / country parts. Country
resolution leans on `pycountry` and a small alias table for the names people
actually type ("USA", "UK", "UAE") that are not official ISO names.
"""

from __future__ import annotations

from typing import Optional

import pycountry

from app.models.candidate import Location
from app.utils.text import collapse_ws

# Common colloquial names -> ISO alpha-2. pycountry's fuzzy search handles most
# real names; this table covers the high-frequency informal aliases it misses.
_COUNTRY_ALIASES: dict[str, str] = {
    "usa": "US",
    "u.s.a": "US",
    "u.s.": "US",
    "us": "US",
    "united states": "US",
    "america": "US",
    "uk": "GB",
    "u.k.": "GB",
    "england": "GB",
    "britain": "GB",
    "great britain": "GB",
    "uae": "AE",
    "south korea": "KR",
    "russia": "RU",
}

_NOISE_TOKENS = {"remote", "hybrid", "onsite", "on-site", "wfh"}


def _resolve_country(token: str) -> Optional[pycountry.db.Country]:
    key = token.strip().lower().rstrip(".")
    if key in _COUNTRY_ALIASES:
        return pycountry.countries.get(alpha_2=_COUNTRY_ALIASES[key])
    # Exact alpha-2 / alpha-3 / name lookups first (cheap + precise).
    for getter in ("alpha_2", "alpha_3", "name"):
        try:
            found = pycountry.countries.get(**{getter: token.strip()})
        except (KeyError, LookupError):
            found = None
        if found:
            return found
    # Last resort: fuzzy search (handles "Republic of Korea" etc).
    try:
        matches = pycountry.countries.search_fuzzy(token)
        return matches[0] if matches else None
    except LookupError:
        return None


def normalize_location(value: Optional[str]) -> Optional[Location]:
    raw = collapse_ws(value)
    if raw is None:
        return None

    # Split on commas; strip pure-noise tokens like "Remote".
    parts = [p.strip() for p in raw.split(",") if p.strip()]
    parts = [p for p in parts if p.lower() not in _NOISE_TOKENS]
    if not parts:
        return Location(raw=raw)

    country = None
    country_token_idx: Optional[int] = None
    # Scan from the right — the country is conventionally the last component.
    for idx in range(len(parts) - 1, -1, -1):
        resolved = _resolve_country(parts[idx])
        if resolved is not None:
            country = resolved
            country_token_idx = idx
            break

    geo_parts = [p for i, p in enumerate(parts) if i != country_token_idx]
    city = geo_parts[0] if geo_parts else None
    region = geo_parts[1] if len(geo_parts) > 1 else None

    return Location(
        raw=raw,
        city=city,
        region=region,
        country_code=getattr(country, "alpha_2", None),
        country_name=getattr(country, "name", None),
    )
