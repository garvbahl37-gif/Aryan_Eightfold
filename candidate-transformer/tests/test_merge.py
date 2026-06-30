"""Tests for the merge engine: policies, conflicts, confidence, dedup."""

from __future__ import annotations

from app.canonical.mapper import normalize_fragment
from app.merge.confidence import compute_confidence
from app.merge.deduplicator import cluster_fragments
from app.merge.resolver import ConflictResolver
from app.models.fragment import CandidateFragment
from app.models.provenance import SourceType


def _resolve(fragments):
    # Merge-policy tests operate on a known single cluster, so we resolve the
    # fragments directly (clustering is exercised separately in TestDeduplication).
    normalized = [normalize_fragment(f) for f in fragments]
    return ConflictResolver().resolve(normalized, "cand-test")


class TestConfidenceEngine:
    def test_base_score_from_source(self):
        assert compute_confidence(SourceType.RESUME).score == 0.90
        assert compute_confidence(SourceType.RECRUITER_NOTES).score == 0.60

    def test_agreement_bonus(self):
        assert compute_confidence(SourceType.RESUME, agreeing_sources=3).score == 1.0

    def test_conflict_penalty(self):
        assert compute_confidence(SourceType.RESUME, had_conflict=True).score == 0.80

    def test_inference_penalty(self):
        assert compute_confidence(SourceType.RESUME, inferred=True).score == 0.75

    def test_score_is_clamped(self):
        assert 0.0 <= compute_confidence(SourceType.RECRUITER_NOTES, inferred=True,
                                         had_conflict=True).score <= 1.0


class TestMergePolicies:
    def test_name_picks_longest_valid(self, resume_fragment, csv_fragment):
        result = _resolve([csv_fragment, resume_fragment])
        assert result.candidate.full_name.value == "Priya Sharma"

    def test_emails_are_unioned(self, resume_fragment, csv_fragment):
        emails = {e.value for e in _resolve([resume_fragment, csv_fragment]).candidate.emails}
        assert emails == {"priya.sharma@gmail.com", "priya@work.com"}

    def test_skills_unioned_and_canonicalized(self, resume_fragment, csv_fragment):
        names = {s.value.name for s in _resolve([resume_fragment, csv_fragment]).candidate.skills}
        assert {"JavaScript", "React", "Python", "Kafka"} <= names
        # "JS" + "Javascript" must not both appear.
        assert sum(1 for n in names if n == "JavaScript") == 1

    def test_headline_takes_highest_trust(self, resume_fragment, csv_fragment):
        assert _resolve([csv_fragment, resume_fragment]).candidate.headline.value == \
            "Senior Software Engineer"


class TestConflictResolution:
    def test_conflict_is_recorded_with_loser(self, resume_fragment, csv_fragment):
        result = _resolve([resume_fragment, csv_fragment])
        name_conflict = next(c for c in result.conflicts if c.field == "full_name")
        assert name_conflict.chosen_source == SourceType.RESUME
        assert any(v == "Priya S" for _, v in name_conflict.rejected)

    def test_stated_value_beats_inferred_years(self):
        resume = CandidateFragment(source=SourceType.RESUME, years_experience=8.0,
                                   inferred_fields={"years_experience"})
        csv = CandidateFragment(source=SourceType.RECRUITER_CSV, years_experience=6.0)
        result = _resolve([resume, csv])
        # CSV's stated 6.0 wins over the resume's inferred 8.0 despite lower trust.
        assert result.candidate.years_experience.value == 6.0

    def test_no_conflict_when_sources_agree(self):
        a = CandidateFragment(source=SourceType.RESUME, headline="Engineer")
        b = CandidateFragment(source=SourceType.RECRUITER_CSV, headline="Engineer")
        result = _resolve([a, b])
        assert not any(c.field == "headline" for c in result.conflicts)
        # Agreement bonus should lift confidence above the bare base.
        assert result.candidate.headline.confidence > 0.90


class TestDeduplication:
    def test_same_person_clusters_together(self, resume_fragment, csv_fragment):
        normalized = [normalize_fragment(resume_fragment), normalize_fragment(csv_fragment)]
        assert len(cluster_fragments(normalized)) == 1

    def test_distinct_people_split(self):
        a = normalize_fragment(CandidateFragment(source=SourceType.RESUME,
                                                 full_name="Alice", emails=["alice@x.com"]))
        b = normalize_fragment(CandidateFragment(source=SourceType.RESUME,
                                                 full_name="Bob", emails=["bob@y.com"]))
        assert len(cluster_fragments([a, b])) == 2

    def test_duplicate_emails_removed_count(self, resume_fragment, csv_fragment):
        result = _resolve([resume_fragment, csv_fragment])
        # gmail address appears in both fragments -> one duplicate removed.
        assert result.dedup.emails_removed >= 1


class TestProvenance:
    def test_every_value_has_provenance(self, resume_fragment, csv_fragment):
        candidate = _resolve([resume_fragment, csv_fragment]).candidate
        for fv in candidate.all_field_values():
            assert fv.provenance, "every field value must carry provenance"

    def test_provenance_records_source(self, resume_fragment):
        candidate = _resolve([resume_fragment]).candidate
        assert candidate.full_name.provenance[0].source == SourceType.RESUME
