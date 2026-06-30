"""The confidence engine.

Confidence is **never random** — it is a small, transparent arithmetic of four
explainable terms, all tunable in one place:

    score = base(source)
          + agreement_bonus      (multiple independent sources agree)
          - conflict_penalty     (other sources disagreed and lost)
          - inference_penalty    (the value was inferred, not stated)

Every computation returns a :class:`ConfidenceBreakdown` so the pipeline can emit
a human-readable justification ("0.90 base (Resume) +0.05 agreement -0.10
conflict = 0.85") into the conflict/transformation reports.
"""

from __future__ import annotations

from dataclasses import dataclass

from app.models.provenance import SourceType, source_base_confidence

# ── Tunable weights (the only knobs) ─────────────────────────────────────────
AGREEMENT_BONUS_PER_SOURCE = 0.05
MAX_AGREEMENT_BONUS = 0.10
CONFLICT_PENALTY = 0.10
INFERENCE_PENALTY = 0.15


@dataclass(frozen=True)
class ConfidenceBreakdown:
    base: float
    agreement_bonus: float
    conflict_penalty: float
    inference_penalty: float
    score: float
    explanation: str


def _clamp(value: float) -> float:
    return max(0.0, min(1.0, round(value, 4)))


def compute_confidence(
    winning_source: SourceType,
    *,
    agreeing_sources: int = 1,
    had_conflict: bool = False,
    inferred: bool = False,
) -> ConfidenceBreakdown:
    """Score a single resolved field value.

    Args:
        winning_source: the source whose value was selected.
        agreeing_sources: how many sources carried this same value (>=1).
        had_conflict: whether at least one source disagreed with the winner.
        inferred: whether the winning value was inferred rather than stated.
    """
    base = source_base_confidence(winning_source)

    extra_agreers = max(0, agreeing_sources - 1)
    agreement_bonus = min(extra_agreers * AGREEMENT_BONUS_PER_SOURCE, MAX_AGREEMENT_BONUS)
    conflict_penalty = CONFLICT_PENALTY if had_conflict else 0.0
    inference_penalty = INFERENCE_PENALTY if inferred else 0.0

    score = _clamp(base + agreement_bonus - conflict_penalty - inference_penalty)

    parts = [f"{base:.2f} base ({winning_source.display_name})"]
    if agreement_bonus:
        parts.append(f"+{agreement_bonus:.2f} agreement(x{agreeing_sources})")
    if conflict_penalty:
        parts.append(f"-{conflict_penalty:.2f} conflict")
    if inference_penalty:
        parts.append(f"-{inference_penalty:.2f} inferred")
    explanation = " ".join(parts) + f" = {score:.2f}"

    return ConfidenceBreakdown(
        base=base,
        agreement_bonus=agreement_bonus,
        conflict_penalty=conflict_penalty,
        inference_penalty=inference_penalty,
        score=score,
        explanation=explanation,
    )


def aggregate_confidence(scores: list[float]) -> float:
    """Aggregate per-field confidences into one overall score (mean, clamped)."""
    if not scores:
        return 0.0
    return _clamp(sum(scores) / len(scores))
