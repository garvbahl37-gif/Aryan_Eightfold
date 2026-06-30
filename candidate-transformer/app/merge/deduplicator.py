"""Entity-level deduplication.

Two responsibilities, both deterministic:

1. **Cluster fragments that describe the same person.** Sources arrive as a flat
   list of fragments; before merging we group them so that, even if a batch
   contains several candidates, each canonical record is built from only its own
   fragments. Identity is established by a shared email, a shared phone, or a
   high-similarity name — combined via union-find so the relation is transitive.

2. **Expose value-level dedup counts** so the processing report can state how
   many duplicate emails/phones/skills were collapsed during the run.
"""

from __future__ import annotations

from dataclasses import dataclass, field

from rapidfuzz import fuzz

from app.models.fragment import NormalizedFragment

#: Name similarity (0..100) above which two fragments are considered the same
#: person on the strength of the name alone.
_NAME_MATCH_THRESHOLD = 90.0


class _UnionFind:
    def __init__(self, n: int) -> None:
        self.parent = list(range(n))

    def find(self, x: int) -> int:
        while self.parent[x] != x:
            self.parent[x] = self.parent[self.parent[x]]
            x = self.parent[x]
        return x

    def union(self, a: int, b: int) -> None:
        ra, rb = self.find(a), self.find(b)
        if ra != rb:
            self.parent[max(ra, rb)] = min(ra, rb)


def _same_person(a: NormalizedFragment, b: NormalizedFragment) -> bool:
    if set(a.emails) & set(b.emails):
        return True
    if set(a.phones) & set(b.phones):
        return True
    if a.full_name and b.full_name:
        if fuzz.token_sort_ratio(a.full_name.lower(), b.full_name.lower()) >= _NAME_MATCH_THRESHOLD:
            return True
    return False


def cluster_fragments(fragments: list[NormalizedFragment]) -> list[list[NormalizedFragment]]:
    """Partition fragments into per-candidate clusters (stable input order)."""
    n = len(fragments)
    if n <= 1:
        return [list(fragments)] if fragments else []

    uf = _UnionFind(n)
    for i in range(n):
        for j in range(i + 1, n):
            if _same_person(fragments[i], fragments[j]):
                uf.union(i, j)

    clusters: dict[int, list[NormalizedFragment]] = {}
    for idx, frag in enumerate(fragments):
        clusters.setdefault(uf.find(idx), []).append(frag)
    # Preserve first-appearance ordering of clusters for deterministic output.
    return [clusters[root] for root in sorted(clusters.keys())]


@dataclass
class DedupStats:
    emails_removed: int = 0
    phones_removed: int = 0
    skills_removed: int = 0
    links_removed: int = 0
    fragments_clustered: int = 0
    details: list[str] = field(default_factory=list)

    @property
    def total_removed(self) -> int:
        return self.emails_removed + self.phones_removed + self.skills_removed + self.links_removed
