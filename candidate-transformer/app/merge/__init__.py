from app.merge.confidence import (
    ConfidenceBreakdown,
    aggregate_confidence,
    compute_confidence,
)
from app.merge.deduplicator import DedupStats, cluster_fragments
from app.merge.resolver import (
    FIELD_POLICIES,
    ConflictResolver,
    FieldConflict,
    MergeResult,
)

__all__ = [
    "compute_confidence",
    "aggregate_confidence",
    "ConfidenceBreakdown",
    "cluster_fragments",
    "DedupStats",
    "ConflictResolver",
    "MergeResult",
    "FieldConflict",
    "FIELD_POLICIES",
]
