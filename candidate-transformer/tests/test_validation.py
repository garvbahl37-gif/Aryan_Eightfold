"""Tests for the schema validator."""

from __future__ import annotations

from app.models.config import FieldMapping, FieldType, ProjectionConfig
from app.validation.schema_validator import SchemaValidator


def _cfg(fields, **kw):
    return ProjectionConfig(name="t", fields=[FieldMapping(**f) for f in fields], **kw)


def test_required_field_present_passes():
    cfg = _cfg([{"path": "name", "from": "full_name", "required": True}])
    report = SchemaValidator(cfg).validate({"name": "Priya"})
    assert report.ok


def test_required_field_missing_fails():
    cfg = _cfg([{"path": "name", "from": "full_name", "required": True}])
    report = SchemaValidator(cfg).validate({"name": None})
    assert not report.ok
    assert report.errors[0].path == "name"


def test_type_mismatch_reported():
    cfg = _cfg([{"path": "n", "from": "years_experience", "type": FieldType.NUMBER}])
    report = SchemaValidator(cfg).validate({"n": "six"})
    assert not report.ok
    assert "expected number" in report.errors[0].message


def test_array_type_ok():
    cfg = _cfg([{"path": "skills", "from": "skills[].name", "type": FieldType.ARRAY}])
    assert SchemaValidator(cfg).validate({"skills": ["a", "b"]}).ok


def test_nested_path_validation():
    cfg = _cfg([{"path": "contact.email", "from": "emails[0]", "required": True,
                 "type": FieldType.STRING}])
    assert SchemaValidator(cfg).validate({"contact": {"email": "a@b.com"}}).ok
    assert not SchemaValidator(cfg).validate({"contact": {}}).ok


def test_validates_unwrapped_value_when_confidence_included():
    cfg = _cfg([{"path": "n", "from": "years_experience", "type": FieldType.NUMBER}],
               include_confidence=True)
    # value is wrapped; validator must look inside the {"value":..} envelope.
    report = SchemaValidator(cfg).validate({"n": {"value": 6.0, "confidence": 0.8}})
    assert report.ok


def test_report_to_dict_shape():
    cfg = _cfg([{"path": "name", "from": "full_name", "required": True}])
    d = SchemaValidator(cfg).validate({}).to_dict()
    assert set(d) == {"ok", "error_count", "warning_count", "issues"}
