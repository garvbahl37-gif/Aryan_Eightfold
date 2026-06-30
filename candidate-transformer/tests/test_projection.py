"""Tests for the projection engine and config-driven output shaping."""

from __future__ import annotations

from app.canonical.mapper import normalize_fragment
from app.merge.deduplicator import cluster_fragments
from app.merge.resolver import ConflictResolver
from app.models.config import (
    FieldMapping,
    FieldType,
    MissingPolicy,
    ProjectionConfig,
    TransformOp,
)
from app.models.fragment import CandidateFragment
from app.models.provenance import SourceType
from app.projection.config_engine import ProjectionEngine, load_config


def _candidate(fragments):
    normalized = [normalize_fragment(f) for f in fragments]
    cluster = cluster_fragments(normalized)[0]
    return ConflictResolver().resolve(cluster, "cand-proj").candidate


def _cfg(fields, **kw):
    return ProjectionConfig(name="t", fields=[FieldMapping(**f) for f in fields], **kw)


class TestPathResolution:
    def test_scalar_field(self, resume_fragment):
        cfg = _cfg([{"path": "name", "from": "full_name"}])
        out = ProjectionEngine(cfg).project(_candidate([resume_fragment]))
        assert out["name"] == "Priya Sharma"

    def test_array_index(self, resume_fragment):
        cfg = _cfg([{"path": "email", "from": "emails[0]"}])
        out = ProjectionEngine(cfg).project(_candidate([resume_fragment]))
        assert out["email"] == "priya.sharma@gmail.com"

    def test_array_map_attribute(self, resume_fragment):
        cfg = _cfg([{"path": "skills", "from": "skills[].name"}])
        out = ProjectionEngine(cfg).project(_candidate([resume_fragment]))
        assert "JavaScript" in out["skills"]

    def test_nested_attribute(self, resume_fragment):
        cfg = _cfg([{"path": "country", "from": "location.country_code"}])
        out = ProjectionEngine(cfg).project(_candidate([resume_fragment]))
        assert out["country"] == "IN"

    def test_nested_output_path(self, resume_fragment):
        cfg = _cfg([{"path": "contact.email", "from": "emails[0]"}])
        out = ProjectionEngine(cfg).project(_candidate([resume_fragment]))
        assert out["contact"]["email"] == "priya.sharma@gmail.com"


class TestTransforms:
    def test_count(self, resume_fragment):
        cfg = _cfg([{"path": "n", "from": "skills[]", "transform": TransformOp.COUNT}])
        out = ProjectionEngine(cfg).project(_candidate([resume_fragment]))
        assert out["n"] == 3

    def test_join_comma(self, resume_fragment):
        cfg = _cfg([{"path": "s", "from": "skills[].name", "transform": TransformOp.JOIN_COMMA}])
        out = ProjectionEngine(cfg).project(_candidate([resume_fragment]))
        assert "JavaScript" in out["s"] and ", " in out["s"]

    def test_upper(self, resume_fragment):
        cfg = _cfg([{"path": "n", "from": "full_name", "transform": TransformOp.UPPER}])
        out = ProjectionEngine(cfg).project(_candidate([resume_fragment]))
        assert out["n"] == "PRIYA SHARMA"


class TestMissingPolicy:
    def test_null_policy_emits_null(self, resume_fragment):
        cfg = _cfg([{"path": "x", "from": "headline"}], on_missing=MissingPolicy.NULL)
        frag = CandidateFragment(source=SourceType.RESUME, full_name="X")  # no headline
        out = ProjectionEngine(cfg).project(_candidate([frag]))
        assert out["x"] is None

    def test_omit_policy_drops_key(self):
        cfg = _cfg([{"path": "x", "from": "headline"}], on_missing=MissingPolicy.OMIT)
        frag = CandidateFragment(source=SourceType.RESUME, full_name="X")
        out = ProjectionEngine(cfg).project(_candidate([frag]))
        assert "x" not in out

    def test_default_value_used(self):
        cfg = _cfg([{"path": "x", "from": "headline", "default": "N/A"}])
        frag = CandidateFragment(source=SourceType.RESUME, full_name="X")
        out = ProjectionEngine(cfg).project(_candidate([frag]))
        assert out["x"] == "N/A"


class TestToggles:
    def test_include_confidence_wraps_value(self, resume_fragment):
        cfg = _cfg([{"path": "name", "from": "full_name"}], include_confidence=True)
        out = ProjectionEngine(cfg).project(_candidate([resume_fragment]))
        assert set(out["name"]) == {"value", "confidence"}

    def test_overall_confidence_present(self, resume_fragment):
        cfg = _cfg([{"path": "name", "from": "full_name"}])
        out = ProjectionEngine(cfg).project(_candidate([resume_fragment]))
        assert "overall_confidence" in out


class TestBundledConfigs:
    def test_all_configs_load(self, configs_dir):
        for name in ("default", "recruiter_view", "interview_view"):
            cfg = load_config(configs_dir / f"{name}.json")
            assert cfg.fields, f"{name} should declare fields"
            assert cfg.fields[0].from_  # alias parsing worked
