"""Helpers to assemble the final on-disk/over-the-wire document for an outcome."""

from __future__ import annotations

from typing import Any

from app.pipeline.pipeline import CandidateOutcome


def outcome_to_document(outcome: CandidateOutcome, *, include_reports: bool = True) -> dict[str, Any]:
    """Bundle the projected record with its validation + processing reports."""
    doc: dict[str, Any] = {"candidate": outcome.projected}
    if include_reports:
        doc["validation"] = outcome.validation.to_dict()
        doc["processing_report"] = outcome.report.to_dict()
    return doc
