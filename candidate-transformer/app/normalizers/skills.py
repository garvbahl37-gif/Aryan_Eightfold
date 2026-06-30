"""Skill canonicalization.

Goal: collapse the many surface forms of the same skill ("JS", "Javascript",
"Java Script" -> "JavaScript") onto one canonical name, with a category, so
skills can be deduplicated and matched across candidates.

Strategy (deterministic, explainable, no ML):
1. Normalize the surface form (lowercase, strip punctuation/whitespace).
2. Exact lookup in a curated alias table -> canonical name + category.
3. Fuzzy fallback via RapidFuzz against known names, accepted only above a
   conservative threshold (so we never silently mangle an unknown skill).
4. Otherwise keep the cleaned surface form, title-cased, as an "unknown" skill.

The catalog is intentionally small but representative; it is trivial to extend
because it is plain data, not code.
"""

from __future__ import annotations

import re
from typing import Optional

from rapidfuzz import fuzz, process

from app.models.candidate import Skill

# canonical name -> (category, [aliases])
_SKILL_CATALOG: dict[str, tuple[str, list[str]]] = {
    "JavaScript": ("language", ["js", "javascript", "java script", "ecmascript", "java-script"]),
    "TypeScript": ("language", ["ts", "typescript", "type script"]),
    "Python": ("language", ["python", "py", "python3"]),
    "Java": ("language", ["java", "core java"]),
    "Go": ("language", ["go", "golang"]),
    "C++": ("language", ["c++", "cpp", "cplusplus"]),
    "C#": ("language", ["c#", "csharp", "c sharp"]),
    "SQL": ("language", ["sql", "structured query language"]),
    "React": ("framework", ["react", "reactjs", "react.js", "react js"]),
    "Angular": ("framework", ["angular", "angularjs", "angular.js"]),
    "Vue.js": ("framework", ["vue", "vuejs", "vue.js"]),
    "Node.js": ("framework", ["node", "nodejs", "node.js", "node js"]),
    "Django": ("framework", ["django"]),
    "FastAPI": ("framework", ["fastapi", "fast api"]),
    "Flask": ("framework", ["flask"]),
    "Spring": ("framework", ["spring", "spring boot", "springboot"]),
    "Docker": ("devops", ["docker"]),
    "Kubernetes": ("devops", ["kubernetes", "k8s", "kube"]),
    "AWS": ("cloud", ["aws", "amazon web services"]),
    "Azure": ("cloud", ["azure", "microsoft azure"]),
    "GCP": ("cloud", ["gcp", "google cloud", "google cloud platform"]),
    "PostgreSQL": ("database", ["postgres", "postgresql", "psql"]),
    "MySQL": ("database", ["mysql"]),
    "MongoDB": ("database", ["mongo", "mongodb"]),
    "Redis": ("database", ["redis"]),
    "Kafka": ("data", ["kafka", "apache kafka"]),
    "Spark": ("data", ["spark", "apache spark", "pyspark"]),
    "Pandas": ("data", ["pandas"]),
    "Machine Learning": ("ml", ["machine learning", "ml"]),
    "Deep Learning": ("ml", ["deep learning", "dl"]),
    "NLP": ("ml", ["nlp", "natural language processing"]),
    "TensorFlow": ("ml", ["tensorflow", "tf"]),
    "PyTorch": ("ml", ["pytorch", "torch"]),
    "Git": ("tooling", ["git"]),
    "GraphQL": ("framework", ["graphql", "graph ql"]),
    "REST": ("concept", ["rest", "restful", "rest api", "rest apis"]),
}

#: Acceptance threshold for the fuzzy fallback (RapidFuzz score, 0..100).
_FUZZY_THRESHOLD = 90.0

_NON_ALNUM_RE = re.compile(r"[^a-z0-9+#.]+")


def _key(value: str) -> str:
    """Normalize a surface form to a comparison key."""
    return _NON_ALNUM_RE.sub(" ", value.strip().lower()).strip()


# Pre-compute the reverse alias index and the fuzzy-match corpus once at import.
_ALIAS_TO_CANONICAL: dict[str, str] = {}
for _canonical, (_category, _aliases) in _SKILL_CATALOG.items():
    _ALIAS_TO_CANONICAL[_key(_canonical)] = _canonical
    for _alias in _aliases:
        _ALIAS_TO_CANONICAL[_key(_alias)] = _canonical
_FUZZY_CHOICES = list(_ALIAS_TO_CANONICAL.keys())


def canonicalize_skill(raw: Optional[str]) -> Optional[Skill]:
    """Map one raw skill string to a canonical :class:`Skill` (or ``None``)."""
    if not raw or not raw.strip():
        return None
    key = _key(raw)
    if not key:
        return None

    # 1) exact alias hit
    canonical = _ALIAS_TO_CANONICAL.get(key)

    # 2) fuzzy fallback, accepted only above threshold
    if canonical is None:
        match = process.extractOne(key, _FUZZY_CHOICES, scorer=fuzz.WRatio)
        if match and match[1] >= _FUZZY_THRESHOLD:
            canonical = _ALIAS_TO_CANONICAL[match[0]]

    if canonical is not None:
        category = _SKILL_CATALOG[canonical][0]
        return Skill(name=canonical, category=category, raw=raw.strip())

    # 3) unknown but valid skill — keep a cleaned title-cased form
    cleaned = " ".join(w.capitalize() for w in key.split())
    return Skill(name=cleaned, category=None, raw=raw.strip())


def canonicalize_skills(values: list[str]) -> list[Skill]:
    """Canonicalize a list of skills and dedupe by canonical name (order-stable)."""
    seen: set[str] = set()
    out: list[Skill] = []
    for raw in values:
        skill = canonicalize_skill(raw)
        if skill and skill.name.lower() not in seen:
            seen.add(skill.name.lower())
            out.append(skill)
    return out
