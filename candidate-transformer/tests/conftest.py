"""Shared fixtures: paths to bundled samples and ready-made fragments."""

from __future__ import annotations

from pathlib import Path

import pytest

from app.models.fragment import CandidateFragment
from app.models.provenance import SourceType

ROOT = Path(__file__).resolve().parents[1]
SAMPLES = ROOT / "sample_inputs"
CONFIGS = ROOT / "configs"


@pytest.fixture
def samples_dir() -> Path:
    return SAMPLES


@pytest.fixture
def configs_dir() -> Path:
    return CONFIGS


@pytest.fixture
def resume_fragment() -> CandidateFragment:
    return CandidateFragment(
        source=SourceType.RESUME,
        full_name="Priya Sharma",
        emails=["priya.sharma@gmail.com"],
        phones=["+91 98765 43210"],
        location="Bengaluru, India",
        headline="Senior Software Engineer",
        skills=["JS", "React", "Python"],
    )


@pytest.fixture
def csv_fragment() -> CandidateFragment:
    return CandidateFragment(
        source=SourceType.RECRUITER_CSV,
        full_name="Priya S",
        emails=["priya.sharma@gmail.com", "priya@work.com"],
        phones=["9876543210"],
        headline="SDE II",
        years_experience=6.0,
        skills=["Javascript", "Kafka"],
    )
