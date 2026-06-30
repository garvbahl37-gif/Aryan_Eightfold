from app.adapters.ats_json_adapter import AtsJsonAdapter
from app.adapters.base import SourceAdapter
from app.adapters.csv_adapter import CsvAdapter
from app.adapters.github_adapter import GithubAdapter
from app.adapters.recruiter_notes_adapter import RecruiterNotesAdapter
from app.adapters.registry import (
    adapter,
    detect_adapter,
    get_adapter_for_source,
    register_adapter,
    registered_sources,
)
from app.adapters.resume_adapter import ResumeAdapter

__all__ = [
    "SourceAdapter",
    "CsvAdapter",
    "ResumeAdapter",
    "AtsJsonAdapter",
    "GithubAdapter",
    "RecruiterNotesAdapter",
    "register_adapter",
    "adapter",
    "detect_adapter",
    "get_adapter_for_source",
    "registered_sources",
]
