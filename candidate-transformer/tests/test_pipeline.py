"""End-to-end pipeline tests, including robustness guarantees."""

from __future__ import annotations

from app.models.provenance import SourceType
from app.pipeline.pipeline import InputSpec, Pipeline
from app.projection.config_engine import load_config
from app.utils.logging import PipelineLogger


def _all_inputs(samples_dir):
    return [
        InputSpec(samples_dir / "resume.pdf", SourceType.RESUME),
        InputSpec(samples_dir / "recruiter.csv", SourceType.RECRUITER_CSV),
        InputSpec(samples_dir / "ats_profile.json", SourceType.ATS_JSON),
        InputSpec(samples_dir / "github_profile.json", SourceType.GITHUB),
        InputSpec(samples_dir / "priya.notes.txt", SourceType.RECRUITER_NOTES),
    ]


def _pipeline(configs_dir, name="default"):
    return Pipeline(load_config(configs_dir / f"{name}.json"), logger=PipelineLogger(echo=False))


class TestHappyPath:
    def test_all_sources_merge_to_one_candidate(self, samples_dir, configs_dir):
        result = _pipeline(configs_dir).run(_all_inputs(samples_dir))
        assert len(result.outcomes) == 1
        out = result.primary
        assert out.projected["full_name"] == "Priya Sharma"
        assert out.validation.ok

    def test_resume_wins_headline_by_trust(self, samples_dir, configs_dir):
        out = _pipeline(configs_dir).run(_all_inputs(samples_dir)).primary
        assert out.projected["headline"] == "Senior Software Engineer"

    def test_report_has_timings_and_stats(self, samples_dir, configs_dir):
        out = _pipeline(configs_dir).run(_all_inputs(samples_dir)).primary
        rep = out.report.to_dict()
        assert rep["timings"]["merge"] >= 0
        assert rep["statistics"]["merged_field_count"] > 0
        assert rep["statistics"]["duplicates_removed"] >= 1

    def test_conflicts_are_explained(self, samples_dir, configs_dir):
        out = _pipeline(configs_dir).run(_all_inputs(samples_dir)).primary
        assert any(c.field == "full_name" for c in out.report.conflicts)
        for c in out.report.conflicts:
            assert c.explanation  # human-readable justification present

    def test_determinism(self, samples_dir, configs_dir):
        r1 = _pipeline(configs_dir).run(_all_inputs(samples_dir)).primary.projected
        r2 = _pipeline(configs_dir).run(_all_inputs(samples_dir)).primary.projected
        assert r1 == r2


class TestRobustness:
    def test_runs_with_only_one_source(self, samples_dir, configs_dir):
        out = _pipeline(configs_dir).run(
            [InputSpec(samples_dir / "recruiter.csv", SourceType.RECRUITER_CSV)]
        ).primary
        assert out is not None
        assert out.projected["full_name"] == "Priya S"

    def test_missing_resume_does_not_crash(self, samples_dir, configs_dir):
        inputs = [
            InputSpec(samples_dir / "does_not_exist.pdf", SourceType.RESUME),
            InputSpec(samples_dir / "recruiter.csv", SourceType.RECRUITER_CSV),
        ]
        result = _pipeline(configs_dir).run(inputs)
        # CSV still produces a candidate; the missing resume is just absent.
        assert result.primary is not None
        assert result.primary.projected["full_name"] == "Priya S"

    def test_malformed_csv_does_not_block_resume(self, tmp_path, samples_dir, configs_dir):
        # A broken source must never prevent a healthy source from being processed.
        bad = tmp_path / "bad.csv"
        bad.write_text('name,email\n"oops, "x"\n', encoding="utf-8")
        inputs = [
            InputSpec(bad, SourceType.RECRUITER_CSV),
            InputSpec(samples_dir / "resume.pdf", SourceType.RESUME),
        ]
        result = _pipeline(configs_dir).run(inputs)  # must not raise
        names = {o.projected.get("full_name") for o in result.outcomes}
        assert "Priya Sharma" in names

    def test_no_inputs_yields_no_outcomes(self, configs_dir):
        result = _pipeline(configs_dir).run([])
        assert result.outcomes == []


class TestAutoDetection:
    def test_auto_detection_without_explicit_types(self, samples_dir, configs_dir):
        inputs = [
            InputSpec(samples_dir / "recruiter.csv"),
            InputSpec(samples_dir / "github_profile.json"),
            InputSpec(samples_dir / "priya.notes.txt"),
        ]
        out = _pipeline(configs_dir).run(inputs).primary
        assert out is not None
        assert "Priya" in out.projected["full_name"]
