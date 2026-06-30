"""The projection engine — runtime-configurable output shaping.

The canonical :class:`Candidate` is immutable as far as projection is concerned;
projection only *reads* from it and emits a new dict shaped by a
:class:`ProjectionConfig`. This is what lets a recruiter view, an interviewer
view, and an API contract all come from one record without code changes.

Supported source-path grammar (the ``from`` field of a mapping):

    full_name                 -> scalar
    emails[0]                 -> indexed list element
    skills[].name             -> map an attribute over every list element
    location.country_code     -> nested attribute on a structured value
    overall_confidence        -> engine-level scalar

Each resolved value carries its confidence and provenance, which the engine
optionally folds into the output based on the config toggles.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Optional

from app.models.candidate import Candidate, FieldValue
from app.models.config import (
    FieldMapping,
    MissingPolicy,
    ProjectionConfig,
    TransformOp,
)
from app.models.provenance import ProvenanceEntry
from app.utils.logging import PipelineLogger

_STAGE = "Projection"
_MISSING = object()
_SEGMENT_RE = re.compile(r"^([A-Za-z_][A-Za-z0-9_]*)(?:\[(\d*)\])?$")


class ProjectionError(Exception):
    """Raised only when a required field is missing under the ERROR policy."""


@dataclass
class _Resolved:
    value: Any = _MISSING
    confidence: Optional[float] = None
    provenance: list[ProvenanceEntry] = field(default_factory=list)

    @property
    def found(self) -> bool:
        return self.value is not _MISSING


# ── candidate -> navigable "entry" views ─────────────────────────────────────
@dataclass
class _Entry:
    """A uniform wrapper so scalars and list-elements resolve identically."""

    value: Any
    confidence: Optional[float] = None
    provenance: list[ProvenanceEntry] = field(default_factory=list)


def _entry(fv: Optional[FieldValue[Any]]) -> Optional[_Entry]:
    if fv is None:
        return None
    return _Entry(value=fv.value, confidence=fv.confidence, provenance=list(fv.provenance))


def _entries(items: list[FieldValue[Any]]) -> list[_Entry]:
    return [_Entry(value=i.value, confidence=i.confidence, provenance=list(i.provenance)) for i in items]


def _build_views(candidate: Candidate) -> dict[str, Any]:
    """Map each canonical field name to an _Entry, list[_Entry], or plain scalar."""
    return {
        "full_name": _entry(candidate.full_name),
        "emails": _entries(candidate.emails),
        "phones": _entries(candidate.phones),
        "location": _entry(candidate.location),
        "links": _entries(candidate.links),
        "headline": _entry(candidate.headline),
        "years_experience": _entry(candidate.years_experience),
        "skills": _entries(candidate.skills),
        "experience": _entries(candidate.experience),
        "education": _entries(candidate.education),
        "candidate_id": _Entry(value=candidate.candidate_id),
        "overall_confidence": _Entry(value=candidate.overall_confidence),
    }


class ProjectionEngine:
    def __init__(self, config: ProjectionConfig, logger: Optional[PipelineLogger] = None):
        self.config = config
        self.log = logger or PipelineLogger(echo=False)

    def project(self, candidate: Candidate) -> dict[str, Any]:
        views = _build_views(candidate)
        output: dict[str, Any] = {}

        for mapping in self.config.fields:
            resolved = self._resolve(views, mapping.from_)
            value = resolved.value if resolved.found else _MISSING

            if value is _MISSING or value is None:
                if not self._apply_missing(mapping, output):
                    continue
            else:
                value = self._transform(value, mapping.transform)
                payload: Any = value
                if self.config.include_confidence and resolved.confidence is not None:
                    payload = {"value": value, "confidence": round(resolved.confidence, 4)}
                if self.config.include_provenance and resolved.provenance:
                    prov = [p.model_dump(mode="json") for p in resolved.provenance]
                    payload = payload if isinstance(payload, dict) else {"value": value}
                    payload["provenance"] = prov
                self._assign(output, mapping.path, payload)

        if self.config.include_overall_confidence:
            output["overall_confidence"] = round(candidate.overall_confidence, 4)

        self.log.info(_STAGE, f"'{self.config.name}' config applied ({len(self.config.fields)} fields)")
        return output

    # ── path resolution ──────────────────────────────────────────────────────
    def _resolve(self, views: dict[str, Any], path: str) -> _Resolved:
        segments = path.split(".")
        head_name, head_idx = self._parse_segment(segments[0])
        if head_name not in views:
            return _Resolved()
        node = views[head_name]

        # Apply the head index / iteration.
        node = self._apply_index(node, head_idx)
        if node is _MISSING:
            return _Resolved()

        # Descend remaining segments into the underlying value objects.
        for seg in segments[1:]:
            name, idx = self._parse_segment(seg)
            node = self._descend(node, name)
            node = self._apply_index(node, idx)
            if node is _MISSING:
                return _Resolved()

        return self._collapse(node)

    @staticmethod
    def _parse_segment(seg: str) -> tuple[str, Optional[str]]:
        m = _SEGMENT_RE.match(seg.strip())
        if not m:
            return seg, None
        name, bracket = m.group(1), m.group(2)
        if bracket is None:
            return name, None          # no brackets
        return name, bracket            # "" => iterate-all, digits => index

    def _apply_index(self, node: Any, idx: Optional[str]) -> Any:
        if idx is None:
            return node
        if not isinstance(node, list):
            return _MISSING
        if idx == "":            # [] -> iterate all
            return node
        i = int(idx)
        return node[i] if -len(node) <= i < len(node) else _MISSING

    def _descend(self, node: Any, name: str) -> Any:
        """Read attribute ``name`` from an _Entry value, or map it over a list."""
        if isinstance(node, list):
            out = [self._descend(item, name) for item in node]
            return [o for o in out if o is not _MISSING]
        if isinstance(node, _Entry):
            obj = node.value
            attr = getattr(obj, name, _MISSING)
            if attr is _MISSING and isinstance(obj, dict):
                attr = obj.get(name, _MISSING)
            if attr is _MISSING:
                return _MISSING
            return _Entry(value=attr, confidence=node.confidence, provenance=node.provenance)
        return _MISSING

    def _collapse(self, node: Any) -> _Resolved:
        if node is _MISSING:
            return _Resolved()
        if isinstance(node, list):
            values = [self._plain(n.value) for n in node if isinstance(n, _Entry)]
            confs = [n.confidence for n in node if isinstance(n, _Entry) and n.confidence is not None]
            prov: list[ProvenanceEntry] = []
            for n in node:
                if isinstance(n, _Entry):
                    prov.extend(n.provenance)
            avg = round(sum(confs) / len(confs), 4) if confs else None
            return _Resolved(value=values, confidence=avg, provenance=prov)
        if isinstance(node, _Entry):
            return _Resolved(value=self._plain(node.value),
                             confidence=node.confidence, provenance=node.provenance)
        return _Resolved(value=node)

    @staticmethod
    def _plain(value: Any) -> Any:
        """Make a value JSON-serializable (unwrap pydantic models)."""
        if hasattr(value, "model_dump"):
            return value.model_dump(mode="json")
        return value

    # ── transforms / missing / assignment ────────────────────────────────────
    def _transform(self, value: Any, op: TransformOp) -> Any:
        if op is TransformOp.NONE:
            return value
        if op is TransformOp.COUNT:
            return len(value) if isinstance(value, (list, str)) else 0
        if op is TransformOp.FIRST:
            return value[0] if isinstance(value, list) and value else value
        if op is TransformOp.JOIN_COMMA:
            return ", ".join(str(v) for v in value) if isinstance(value, list) else str(value)
        if isinstance(value, str):
            if op is TransformOp.UPPER:
                return value.upper()
            if op is TransformOp.LOWER:
                return value.lower()
            if op is TransformOp.TITLE:
                return value.title()
        return value

    def _apply_missing(self, mapping: FieldMapping, output: dict[str, Any]) -> bool:
        """Handle a missing value; return True if a value was written, else False."""
        if mapping.default is not None:
            self._assign(output, mapping.path, mapping.default)
            return True
        policy = self.config.on_missing
        if mapping.required and policy is not MissingPolicy.OMIT:
            # Required + missing is escalated to the validator via a null marker,
            # unless the policy is to hard-error right here.
            if policy is MissingPolicy.ERROR:
                raise ProjectionError(f"Required field '{mapping.path}' resolved to nothing")
        if policy is MissingPolicy.OMIT:
            self.log.debug(_STAGE, f"Omitted missing field '{mapping.path}'")
            return False
        if policy is MissingPolicy.ERROR and mapping.required:
            raise ProjectionError(f"Required field '{mapping.path}' resolved to nothing")
        self._assign(output, mapping.path, None)
        return True

    @staticmethod
    def _assign(output: dict[str, Any], dotted_path: str, value: Any) -> None:
        """Write ``value`` into ``output`` at a dotted path, creating nesting."""
        parts = dotted_path.split(".")
        cursor = output
        for part in parts[:-1]:
            cursor = cursor.setdefault(part, {})
            if not isinstance(cursor, dict):  # pragma: no cover - defensive
                return
        cursor[parts[-1]] = value


def load_config(path: str | Path) -> ProjectionConfig:
    """Load and validate a projection config JSON file."""
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    return ProjectionConfig.model_validate(data)
