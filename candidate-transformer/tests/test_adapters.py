"""Tests for source adapters, including robustness on malformed input."""

from __future__ import annotations

from pathlib import Path

from app.adapters import (
    AtsJsonAdapter,
    CsvAdapter,
    GithubAdapter,
    ResumeAdapter,
    detect_adapter,
)
from app.models.provenance import SourceType


class TestCsvAdapter:
    def test_parses_sample(self, samples_dir):
        frag = CsvAdapter(samples_dir / "recruiter.csv").parse()
        assert frag.source == SourceType.RECRUITER_CSV
        assert frag.full_name == "Priya S"
        assert "priya.sharma@gmail.com" in frag.emails
        assert frag.years_experience == 6.0
        assert "JS" in frag.skills

    def test_malformed_csv_does_not_crash(self, tmp_path):
        bad = tmp_path / "bad.csv"
        bad.write_text('name,email\n"unterminated, "quote\n', encoding="utf-8")
        frag = CsvAdapter(bad).parse()  # must not raise
        assert frag.source == SourceType.RECRUITER_CSV

    def test_empty_csv_returns_empty_fragment(self, tmp_path):
        empty = tmp_path / "e.csv"
        empty.write_text("name,email\n", encoding="utf-8")
        frag = CsvAdapter(empty).parse()
        assert frag.full_name is None


class TestResumeAdapter:
    def test_parses_pdf(self, samples_dir):
        frag = ResumeAdapter(samples_dir / "resume.pdf").parse()
        assert frag.full_name == "Priya Sharma"
        assert "priya.sharma@gmail.com" in frag.emails
        assert frag.experience  # at least one role parsed
        assert "years_experience" in frag.inferred_fields

    def test_parses_txt(self, samples_dir):
        frag = ResumeAdapter(samples_dir / "resume.txt").parse()
        assert frag.headline and "Engineer" in frag.headline

    def test_missing_file_returns_empty(self, tmp_path):
        frag = ResumeAdapter(tmp_path / "nope.pdf").parse()  # must not raise
        assert frag.full_name is None
        assert frag.emails == []

    def test_corrupt_pdf_returns_empty(self, tmp_path):
        corrupt = tmp_path / "corrupt.pdf"
        corrupt.write_bytes(b"%PDF-1.4 this is not a real pdf body")
        frag = ResumeAdapter(corrupt).parse()  # must not raise
        assert frag.full_name is None


class TestJsonAdapters:
    def test_ats_adapter(self, samples_dir):
        frag = AtsJsonAdapter(samples_dir / "ats_profile.json").parse()
        assert frag.full_name == "Priya Sharma"
        assert frag.years_experience == 6.5

    def test_github_adapter_infers_skills(self, samples_dir):
        frag = GithubAdapter(samples_dir / "github_profile.json").parse()
        assert "Python" in frag.skills
        assert "skills" in frag.inferred_fields

    def test_invalid_json_does_not_crash(self, tmp_path):
        bad = tmp_path / "bad.json"
        bad.write_text("{not valid json", encoding="utf-8")
        assert AtsJsonAdapter(bad).parse().full_name is None


class TestDetection:
    def test_detects_csv(self, samples_dir):
        assert detect_adapter(samples_dir / "recruiter.csv") is CsvAdapter

    def test_github_json_beats_ats(self, samples_dir):
        # github_profile.json has a "login" marker -> GitHub adapter, not ATS.
        assert detect_adapter(samples_dir / "github_profile.json") is GithubAdapter

    def test_notes_not_claimed_by_resume(self, samples_dir):
        adapter = detect_adapter(samples_dir / "priya.notes.txt")
        assert adapter.source_type == SourceType.RECRUITER_NOTES

    def test_unknown_extension_returns_none(self, tmp_path: Path):
        f = tmp_path / "x.bin"
        f.write_bytes(b"\x00\x01")
        assert detect_adapter(f) is None
