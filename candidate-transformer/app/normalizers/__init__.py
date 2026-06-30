"""Pure, deterministic normalization functions.

Each normalizer is a free function (no shared mutable state) so it can be unit
tested in isolation and reused outside the pipeline. Normalizers never raise on
bad input: they return ``None``/empty and let the caller log a warning. This is
central to the robustness guarantee — a bad phone number must never crash a run.
"""

from app.normalizers.dates import normalize_date_range, normalize_year_month
from app.normalizers.email import normalize_email, normalize_emails
from app.normalizers.location import normalize_location
from app.normalizers.phone import normalize_phone, normalize_phones
from app.normalizers.skills import canonicalize_skill, canonicalize_skills

__all__ = [
    "normalize_email",
    "normalize_emails",
    "normalize_phone",
    "normalize_phones",
    "normalize_year_month",
    "normalize_date_range",
    "normalize_location",
    "canonicalize_skill",
    "canonicalize_skills",
]
