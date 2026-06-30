"""Adapter registry + source auto-detection (the plugin system).

New sources register themselves here; the pipeline never imports concrete
adapters directly. This is the open/closed seam of the platform: dropping in a
new adapter module and calling :func:`register_adapter` (or using the
:func:`adapter` decorator) is the *entire* integration cost.

Detection picks the highest-priority adapter whose ``can_handle`` accepts a file,
so explicit-but-overlapping cases (a GitHub JSON vs a generic ATS JSON) resolve
deterministically.
"""

from __future__ import annotations

from pathlib import Path
from typing import Optional, Type

from app.adapters.ats_json_adapter import AtsJsonAdapter
from app.adapters.base import SourceAdapter
from app.adapters.csv_adapter import CsvAdapter
from app.adapters.github_adapter import GithubAdapter
from app.adapters.recruiter_notes_adapter import RecruiterNotesAdapter
from app.adapters.resume_adapter import ResumeAdapter
from app.models.provenance import SourceType, source_priority

# Registry keyed by source type; ordered iteration is derived from source priority.
_REGISTRY: dict[SourceType, Type[SourceAdapter]] = {}


def register_adapter(adapter_cls: Type[SourceAdapter]) -> Type[SourceAdapter]:
    """Register an adapter class. Idempotent; last registration for a type wins."""
    _REGISTRY[adapter_cls.source_type] = adapter_cls
    return adapter_cls


def adapter(adapter_cls: Type[SourceAdapter]) -> Type[SourceAdapter]:
    """Decorator form of :func:`register_adapter`."""
    return register_adapter(adapter_cls)


def get_adapter_for_source(source: SourceType) -> Optional[Type[SourceAdapter]]:
    return _REGISTRY.get(source)


def registered_sources() -> list[SourceType]:
    return list(_REGISTRY.keys())


def detect_adapter(path: str | Path) -> Optional[Type[SourceAdapter]]:
    """Return the best adapter class for ``path`` by trust-priority order."""
    p = Path(path)
    candidates = [
        cls for cls in _REGISTRY.values() if cls.can_handle(p)
    ]
    if not candidates:
        return None
    # Most-trusted source wins ambiguous detection (lower priority number first).
    candidates.sort(key=lambda c: source_priority(c.source_type))
    return candidates[0]


# Register the built-in adapters. The order here is irrelevant — detection uses
# trust priority — but listing them makes the default capability set explicit.
for _cls in (CsvAdapter, ResumeAdapter, AtsJsonAdapter, GithubAdapter, RecruiterNotesAdapter):
    register_adapter(_cls)
