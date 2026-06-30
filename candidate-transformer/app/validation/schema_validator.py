"""Output validation against the projection config's declared contract.

After projection we verify that the emitted document actually satisfies what the
config promised: required fields are present and non-null, and declared types
match. Validation never raises for data problems — it returns a structured
:class:`ValidationReport` of issues so callers (CLI/API) can decide how loud to
be. This keeps the engine robust while still surfacing precise, actionable errors.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Optional

from app.models.config import FieldType, ProjectionConfig


class Severity(str, Enum):
    ERROR = "error"
    WARNING = "warning"


@dataclass
class ValidationIssue:
    path: str
    message: str
    severity: Severity = Severity.ERROR

    def __str__(self) -> str:
        return f"[{self.severity.value.upper()}] {self.path}: {self.message}"


@dataclass
class ValidationReport:
    issues: list[ValidationIssue] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        return not any(i.severity is Severity.ERROR for i in self.issues)

    @property
    def errors(self) -> list[ValidationIssue]:
        return [i for i in self.issues if i.severity is Severity.ERROR]

    @property
    def warnings(self) -> list[ValidationIssue]:
        return [i for i in self.issues if i.severity is Severity.WARNING]

    def to_dict(self) -> dict[str, Any]:
        return {
            "ok": self.ok,
            "error_count": len(self.errors),
            "warning_count": len(self.warnings),
            "issues": [{"path": i.path, "message": i.message, "severity": i.severity.value}
                       for i in self.issues],
        }


_TYPE_CHECKS = {
    FieldType.STRING: lambda v: isinstance(v, str),
    FieldType.NUMBER: lambda v: isinstance(v, (int, float)) and not isinstance(v, bool),
    FieldType.BOOLEAN: lambda v: isinstance(v, bool),
    FieldType.ARRAY: lambda v: isinstance(v, list),
    FieldType.OBJECT: lambda v: isinstance(v, dict),
    FieldType.ANY: lambda v: True,
}


class SchemaValidator:
    def __init__(self, config: ProjectionConfig):
        self.config = config

    def validate(self, output: dict[str, Any]) -> ValidationReport:
        report = ValidationReport()
        for mapping in self.config.fields:
            raw = self._read(output, mapping.path)
            value = self._unwrap(raw)

            present = raw is not _MISSING and value is not None
            if not present:
                if mapping.required:
                    report.issues.append(
                        ValidationIssue(mapping.path, "required field is missing or null")
                    )
                continue

            if mapping.type is not FieldType.ANY and not _TYPE_CHECKS[mapping.type](value):
                report.issues.append(
                    ValidationIssue(
                        mapping.path,
                        f"expected {mapping.type.value}, got {type(value).__name__}",
                    )
                )
        return report

    # ── helpers ──────────────────────────────────────────────────────────────
    def _unwrap(self, raw: Any) -> Any:
        """If confidence/provenance wrapping is on, validate the inner value."""
        if (
            self.config.include_confidence
            and isinstance(raw, dict)
            and "value" in raw
        ):
            return raw["value"]
        return raw

    @staticmethod
    def _read(output: dict[str, Any], dotted_path: str) -> Any:
        cursor: Any = output
        for part in dotted_path.split("."):
            if isinstance(cursor, dict) and part in cursor:
                cursor = cursor[part]
            else:
                return _MISSING
        return cursor


_MISSING = object()
