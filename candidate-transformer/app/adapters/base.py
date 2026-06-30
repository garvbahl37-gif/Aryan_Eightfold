"""The source-adapter contract.

Every input type — CSV, resume, ATS export, GitHub profile, recruiter notes —
implements this one interface and nothing more. An adapter's single job is
*extraction*: read its source and emit a :class:`CandidateFragment`.

Adapters deliberately know nothing about normalization, merging, confidence, or
projection. That separation is what makes adding a new source a self-contained,
low-risk change (open/closed principle in practice).
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from pathlib import Path
from typing import Optional

from app.models.fragment import CandidateFragment
from app.models.provenance import SourceType
from app.utils.logging import PipelineLogger


class SourceAdapter(ABC):
    """Abstract base every concrete adapter inherits from."""

    #: The source identity this adapter produces. Subclasses must set it.
    source_type: SourceType = SourceType.UNKNOWN

    def __init__(self, path: str | Path, logger: Optional[PipelineLogger] = None) -> None:
        self.path = Path(path)
        self.logger = logger or PipelineLogger(echo=False)

    @property
    def stage_name(self) -> str:
        return f"{self.source_type.display_name} Adapter"

    @abstractmethod
    def parse(self) -> CandidateFragment:
        """Extract a single fragment from :attr:`path`.

        Implementations must never raise on malformed-but-readable input — they
        log a warning and return whatever could be salvaged (possibly an empty
        fragment). A missing/unreadable file may raise; the pipeline catches it.
        """

    @classmethod
    def can_handle(cls, path: Path) -> bool:  # pragma: no cover - overridden
        """Heuristic used by source auto-detection. Default: never."""
        return False

    # Shared helper so every adapter tags its fragment with traceable origin.
    def _empty_fragment(self) -> CandidateFragment:
        return CandidateFragment(source=self.source_type, source_ref=self.path.name)
