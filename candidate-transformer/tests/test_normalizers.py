"""Unit tests for the normalization layer."""

from __future__ import annotations

import pytest

from app.normalizers.dates import normalize_date_range, normalize_year_month
from app.normalizers.email import normalize_emails
from app.normalizers.location import normalize_location
from app.normalizers.phone import normalize_phone, normalize_phones
from app.normalizers.skills import canonicalize_skill, canonicalize_skills


class TestPhone:
    def test_e164_with_country_code(self):
        assert normalize_phone("+91 98765 43210") == "+919876543210"

    def test_e164_with_default_region(self):
        assert normalize_phone("(415) 555-2671", region="US") == "+14155552671"

    def test_invalid_returns_none(self):
        assert normalize_phone("12345") is None
        assert normalize_phone("") is None
        assert normalize_phone(None) is None

    def test_dedupe_after_normalization(self):
        # Two surface forms of the same number collapse to one.
        result = normalize_phones(["+91 98765 43210", "098765 43210", "9876543210"])
        assert result == ["+919876543210"]


class TestEmail:
    def test_lowercases_and_trims(self):
        assert normalize_emails(["  John.Doe@Example.COM "]) == ["john.doe@example.com"]

    def test_strips_mailto_and_brackets(self):
        assert normalize_emails(["<mailto:a@b.com>"]) == ["a@b.com"]

    def test_rejects_invalid(self):
        assert normalize_emails(["not-an-email", "x@@y"]) == []

    def test_dedupe_preserves_order(self):
        assert normalize_emails(["b@x.com", "a@x.com", "b@x.com"]) == ["b@x.com", "a@x.com"]


class TestDates:
    @pytest.mark.parametrize(
        "value,expected",
        [("Jan 2021", "2021-01"), ("2021-03", "2021-03"), ("March 2020", "2020-03"),
         ("01/2019", "2019-01")],
    )
    def test_year_month(self, value, expected):
        assert normalize_year_month(value) == expected

    def test_unparseable_returns_none(self):
        assert normalize_year_month("not a date") is None

    def test_range_with_present(self):
        start, end, current = normalize_date_range("Jan 2020 - Present")
        assert (start, end, current) == ("2020-01", None, True)

    def test_closed_range(self):
        start, end, current = normalize_date_range("Jun 2018 - Dec 2020")
        assert (start, end, current) == ("2018-06", "2020-12", False)


class TestLocation:
    def test_full_us_location(self):
        loc = normalize_location("San Francisco, CA, USA")
        assert loc.city == "San Francisco"
        assert loc.country_code == "US"

    def test_city_country(self):
        loc = normalize_location("Bangalore, India")
        assert loc.country_code == "IN"
        assert loc.city == "Bangalore"

    def test_strips_remote_noise(self):
        loc = normalize_location("Remote, Germany")
        assert loc.country_code == "DE"

    def test_unknown_country_keeps_raw(self):
        loc = normalize_location("Atlantis")
        assert loc.country_code is None
        assert loc.raw == "Atlantis"


class TestSkills:
    @pytest.mark.parametrize(
        "raw,expected",
        [("JS", "JavaScript"), ("Java Script", "JavaScript"), ("ReactJS", "React"),
         ("node", "Node.js"), ("ML", "Machine Learning"), ("Postgres", "PostgreSQL"),
         ("k8s", "Kubernetes")],
    )
    def test_canonicalization(self, raw, expected):
        skill = canonicalize_skill(raw)
        assert skill is not None and skill.name == expected

    def test_unknown_skill_is_kept_titlecased(self):
        skill = canonicalize_skill("Cobol")
        assert skill.name == "Cobol"
        assert skill.category is None

    def test_dedupe_by_canonical_name(self):
        names = [s.name for s in canonicalize_skills(["JS", "javascript", "Java Script"])]
        assert names == ["JavaScript"]
