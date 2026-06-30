# Candidate Transformer

A configurable, **deterministic** multi-source candidate data transformer. It
ingests candidate information from heterogeneous sources (resume PDF, recruiter
CSV, ATS export, GitHub profile, recruiter notes), folds them into **one
canonical profile**, resolves conflicts by explicit policy, tracks full
**provenance**, assigns **explainable confidence** scores, validates the output,
and supports **runtime-configurable output projection** — all from local files,
with no database.

This is a data-platform engine, not an AI/LLM project. Every decision it makes is
reproducible and auditable.

> **Worked example:** the bundled `sample_inputs/` describe one candidate,
> *Priya Sharma*, across five sources with deliberate disagreements (different
> name forms, headlines, years of experience, an extra email, a stale location).
> Running the pipeline reconciles them into a single trustworthy record and
> explains every choice.

---

## Table of contents

- [Why this design](#why-this-design)
- [Architecture](#architecture)
- [The pipeline](#the-pipeline)
- [Folder structure](#folder-structure)
- [Installation](#installation)
- [Usage](#usage)
  - [CLI](#cli)
  - [HTTP API](#http-api)
  - [Library](#library)
- [Configuration (projection)](#configuration-projection)
- [Core concepts](#core-concepts)
  - [Canonical model](#canonical-model)
  - [Normalization](#normalization)
  - [Merge & conflict resolution](#merge--conflict-resolution)
  - [Confidence engine](#confidence-engine)
  - [Provenance](#provenance)
  - [Validation](#validation)
- [Extending: add a new source in ~40 lines](#extending-add-a-new-source-in-40-lines)
- [Testing](#testing)
- [Design decisions & tradeoffs](#design-decisions--tradeoffs)
- [Future improvements](#future-improvements)

---

## Why this design

Five principles drove every module boundary:

| Principle | How it shows up |
|---|---|
| **Deterministic** | No randomness anywhere. Confidence is arithmetic; conflicts resolve by a fixed trust order; the same inputs always produce byte-identical output (`test_pipeline.py::test_determinism`). |
| **Explainable** | Every value carries provenance and a confidence breakdown string (`"0.90 base (Resume) +0.05 agreement -0.10 conflict = 0.85"`). |
| **Modular** | Adapters only *extract*; normalizers only *clean*; the resolver only *merges*; the projection engine only *reshapes*. No module reaches across that line. |
| **Extensible** | A new source is one class + one registration. Detection, merging, confidence and projection pick it up for free. |
| **Robust** | A missing resume, corrupt PDF, malformed CSV, bad phone, or unknown country never crashes a run — it logs a warning and continues. |

---

## Architecture

Clean architecture with strict dependency direction: outer layers (adapters,
API/CLI) depend on the core (`models`), never the reverse.

```
                ┌─────────────────────────────────────────────────────────┐
   Interfaces   │   cli.py (Typer)        main.py (FastAPI)                │
                └───────────────┬─────────────────────┬───────────────────┘
                                │                     │
                ┌───────────────▼─────────────────────▼───────────────────┐
   Orchestration│                  app/pipeline                           │
                │      (control flow + robustness only, no business logic) │
                └───┬─────────┬─────────┬─────────┬─────────┬─────────┬────┘
                    │         │         │         │         │         │
            ┌───────▼──┐ ┌────▼─────┐ ┌─▼──────┐ ┌▼───────┐ ┌▼────────┐ ┌▼─────────┐
   Domain   │ adapters │ │normaliz. │ │ merge  │ │project.│ │validation│ │ canonical│
            │ +registry│ │ (5 mods) │ │resolver│ │ engine │ │          │ │  mapper  │
            └───────┬──┘ └────┬─────┘ └─┬──────┘ └┬───────┘ └┬─────────┘ └┬─────────┘
                    └─────────┴─────────┴────┬────┴──────────┴────────────┘
                                ┌────────────▼───────────────┐
   Core                         │   app/models  (Pydantic)   │
                                │  candidate · fragment ·     │
                                │  provenance · config        │
                                └─────────────────────────────┘
```

**Key boundary:** an *adapter* may import *models*, but knows nothing about
merging, confidence, or projection. This is what makes the system safe to extend.

---

## The pipeline

```
 Source Files
     │
     ▼
 Source Detection ──────────► app/adapters/registry.py  (trust-priority detection)
     │
     ▼
 Source Adapters ───────────► CandidateFragment   (raw, single-source extraction)
     │
     ▼
 Normalization  ────────────► NormalizedFragment  (phones→E.164, skills→canonical, …)
     │
     ▼
 Deduplication / Clustering ► group fragments that describe the same person
     │
     ▼
 Conflict Resolution ───────► deterministic merge policies per field
     │
     ▼
 Confidence Assignment ─────► base + agreement − conflict − inference
     │
     ▼
 Provenance Tracking ───────► every value records source + method
     │
     ▼
 Canonical Record ──────────► Candidate  (the one trustworthy profile)
     │
     ▼
 Projection Layer ──────────► config-driven output shaping
     │
     ▼
 Validation ────────────────► required fields, types, nesting
     │
     ▼
 Output JSON  +  Processing / Conflict / Validation reports
```

Each stage is timed; the processing report exposes per-stage wall-clock metrics.

---

## Folder structure

```
candidate-transformer/
├── app/
│   ├── adapters/            # one class per source + registry/auto-detection
│   │   ├── base.py          #   SourceAdapter ABC (the contract)
│   │   ├── csv_adapter.py   #   ✓ Recruiter CSV
│   │   ├── resume_adapter.py#   ✓ Resume PDF/TXT (heuristic extraction)
│   │   ├── ats_json_adapter.py
│   │   ├── github_adapter.py
│   │   ├── recruiter_notes_adapter.py
│   │   └── registry.py      #   plugin registration + detection
│   ├── parser/              # PyMuPDF document text extraction
│   ├── canonical/           # mapper: raw fragment → normalized fragment
│   ├── normalizers/         # phone · email · dates · location · skills
│   ├── merge/               # resolver · confidence · deduplicator
│   ├── projection/          # config_engine (runtime output shaping)
│   ├── validation/          # schema_validator
│   ├── models/              # Pydantic: candidate · fragment · provenance · config
│   ├── pipeline/            # pipeline · reporting · serialization
│   └── utils/               # logging · text helpers
├── configs/                 # default · recruiter_view · interview_view
├── sample_inputs/           # one candidate across 5 sources (with conflicts)
├── outputs/                 # example generated outputs
├── tests/                   # 90 pytest tests
├── cli.py                   # Typer CLI
├── main.py                  # FastAPI surface
├── requirements.txt
├── pyproject.toml
└── README.md
```

---

## Installation

Requires **Python 3.12+**.

```bash
cd candidate-transformer
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

---

## Usage

### CLI

Transform the bundled sample candidate with the recruiter view:

```bash
python cli.py transform \
  --resume sample_inputs/resume.pdf \
  --csv    sample_inputs/recruiter.csv \
  --ats    sample_inputs/ats_profile.json \
  --github sample_inputs/github_profile.json \
  --notes  sample_inputs/priya.notes.txt \
  --config configs/recruiter_view.json \
  --output outputs/priya.json
```

The CLI prints a summary table, a conflict-resolution table, and writes the full
document (record + validation + processing report) to `--output`.

Other commands and flags:

```bash
python cli.py transform --source sample_inputs/recruiter.csv --config configs/default.json
                                          # auto-detect source type (repeatable)
python cli.py transform ... --verbose     # echo every stage-tagged pipeline log
python cli.py detect sample_inputs/github_profile.json   # which adapter handles a file
python cli.py policies                    # print every field's merge policy
```

> **Note:** `--source` lets the engine auto-detect the adapter; the explicit
> `--resume/--csv/...` flags pin the source type when you already know it.

### HTTP API

```bash
uvicorn main:app --reload
```

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/` | Service info: version, registered sources, available configs |
| `GET` | `/policies` | Documented merge policy per field |
| `GET` | `/configs/{name}` | Return a projection config |
| `POST` | `/transform` | Multipart upload of source files + `config` name → transformed record |

```bash
curl -F config=recruiter_view \
     -F resume=@sample_inputs/resume.pdf \
     -F csv=@sample_inputs/recruiter.csv \
     http://127.0.0.1:8000/transform
```

### Library

```python
from app.pipeline import Pipeline, InputSpec
from app.projection import load_config
from app.models.provenance import SourceType

pipe = Pipeline(load_config("configs/default.json"))
result = pipe.run([
    InputSpec("sample_inputs/resume.pdf", SourceType.RESUME),
    InputSpec("sample_inputs/recruiter.csv", SourceType.RECRUITER_CSV),
])
outcome = result.primary
print(outcome.projected)            # the shaped record
print(outcome.report.to_dict())     # timings, conflicts, dedup, confidence
print(outcome.validation.ok)        # schema validity
```

---

## Configuration (projection)

The canonical record **never changes**. Projection reads from it and emits a new
shape defined entirely by JSON — no code changes to add a view.

```jsonc
{
  "name": "recruiter_view",
  "include_confidence": true,        // wrap each value as {value, confidence}
  "include_provenance": false,       // attach the provenance trail per field
  "include_overall_confidence": true,
  "on_missing": "null",              // null | omit | error
  "fields": [
    { "path": "name",                  "from": "full_name",          "required": true },
    { "path": "contact.primary_email", "from": "emails[0]",          "required": true, "type": "string" },
    { "path": "skills",                "from": "skills[].name",      "type": "array" },
    { "path": "skill_count",           "from": "skills[]",           "transform": "count" }
  ]
}
```

**Source-path grammar** (the `from` field):

| Form | Meaning |
|---|---|
| `full_name` | scalar field |
| `emails[0]` | indexed list element |
| `skills[].name` | map an attribute over every list element |
| `location.country_code` | nested attribute on a structured value |

**Projection features:** field selection · renaming · nested output paths · array
indexing · array mapping · transforms (`count`, `first`, `join_comma`, `upper`,
`lower`, `title`) · default values · missing-value policy · confidence toggle ·
provenance toggle.

Three views ship in `configs/`: **default** (full record), **recruiter_view**
(compact contact + confidence), **interview_view** (identity + full history,
omitting blanks).

---

## Core concepts

### Canonical model

`app/models/candidate.py`. Every field is a `FieldValue[T]` that bundles the
value with its `confidence` and a list of `ProvenanceEntry`. Explainability is
structural, not bolted on.

```
Candidate
 ├─ full_name        : FieldValue[str]
 ├─ emails / phones  : list[FieldValue[str]]
 ├─ location         : FieldValue[Location]      (city, region, ISO-3166 country)
 ├─ links            : list[FieldValue[Link]]
 ├─ headline         : FieldValue[str]
 ├─ years_experience : FieldValue[float]
 ├─ skills           : list[FieldValue[Skill]]
 ├─ experience       : list[FieldValue[Experience]]
 ├─ education        : list[FieldValue[Education]]
 ├─ provenance       : list[ProvenanceEntry]      (flat ledger)
 └─ overall_confidence : float
```

### Normalization

Dedicated, pure, independently-tested modules in `app/normalizers/`:

| Field | Rule |
|---|---|
| **Phone** | → E.164 via `phonenumbers` (`+91 98765 43210` → `+919876543210`). |
| **Email** | lowercase, trim, strip `mailto:`/brackets, validate, dedupe. |
| **Dates** | → `YYYY-MM` via `dateparser` (`"Jan 2021"` → `2021-01`); ranges detect *Present*. |
| **Country** | → ISO-3166 alpha-2 via `pycountry` + alias table (`USA`→`US`, `UK`→`GB`). |
| **Skills** | canonical names via curated catalog + RapidFuzz fallback (`JS`,`Java Script`,`ReactJS` → `JavaScript`,`React`). |

Normalizers never raise — bad input returns `None`/empty.

### Merge & conflict resolution

`app/merge/resolver.py`. **Never overwrite blindly.** Each field has an explicit,
documented policy (also printable via `cli.py policies`):

| Field | Policy |
|---|---|
| `full_name` | longest valid name; ties → highest trust |
| `emails` / `phones` / `links` | union (after normalization) |
| `skills` | union by canonical name |
| `headline` / `location` | highest-trust source wins |
| `years_experience` | **stated value beats inferred**, then highest trust |
| `experience` | merge by company (most complete entry) |
| `education` | merge by institution |

**Conflict resolution trust order:**
`Resume → Recruiter CSV → ATS JSON → GitHub → Recruiter Notes`.

Every losing value is preserved in a `FieldConflict` for the conflict report —
conflicts are surfaced, never silently dropped.

### Confidence engine

`app/merge/confidence.py`. Confidence is **never random** — it is transparent
arithmetic with four tunable terms:

```
score = base(source)          # Resume .90 · CSV .85 · ATS .80 · GitHub .75 · Notes .60
      + agreement_bonus        # +0.05 per extra agreeing source (cap +0.10)
      − conflict_penalty       # −0.10 when a source disagreed and lost
      − inference_penalty      # −0.15 when the value was inferred, not stated
```

Each computation yields a human-readable explanation, e.g.
`0.90 base (Resume) +0.05 agreement(x2) -0.10 conflict = 0.85`. Overall
confidence is the mean across populated fields.

### Provenance

`app/models/provenance.py`. Every value records `{field, value, source, method}`
(plus optional timestamp). `method` is one of *direct / parsed / normalized /
inferred / merged*. Enable `include_provenance` in a config to surface the full
trail in the output.

### Validation

`app/validation/schema_validator.py`. After projection, the output is checked
against the config's declared contract: required fields present & non-null,
declared types match (including inside confidence envelopes), nested paths
resolved. Returns a structured `ValidationReport` — it never throws on data
problems, so callers choose how loud to be.

---

## Extending: add a new source in ~40 lines

The architecture's payoff. To support, say, a LinkedIn export:

```python
# app/adapters/linkedin_adapter.py
from pathlib import Path
from app.adapters.base import SourceAdapter
from app.adapters.registry import register_adapter
from app.models.fragment import CandidateFragment
from app.models.provenance import SourceType   # add LINKEDIN = "linkedin" + trust weight

@register_adapter
class LinkedInAdapter(SourceAdapter):
    source_type = SourceType.LINKEDIN

    @classmethod
    def can_handle(cls, path: Path) -> bool:
        return path.name.endswith(".linkedin.json")

    def parse(self) -> CandidateFragment:
        frag = self._empty_fragment()
        # ... extract into frag.full_name, frag.emails, frag.skills, ...
        return frag
```

That's the **entire** integration. Detection, normalization, clustering,
conflict resolution, confidence, provenance, projection and validation all work
with the new source automatically — no changes anywhere else.

---

## Testing

```bash
python -m pytest          # 90 tests
```

Coverage spans every layer: phone/skill/date/location/email normalization,
merge policies, conflict resolution, confidence arithmetic, deduplication,
provenance, projection (paths, transforms, missing policies, toggles), schema
validation, adapters (including malformed/corrupt/missing inputs), full-pipeline
happy path, **robustness** (missing resume, malformed CSV, no inputs), **source
auto-detection**, and **determinism**.

---

## Design decisions & tradeoffs

- **`FieldValue[T]` wrapper everywhere.** Verbose, but it makes provenance and
  confidence *impossible to lose* — they travel with the value through every
  stage. Chosen over a side-car metadata map that could drift out of sync.
- **Fragment → NormalizedFragment → Candidate (three stages).** More types, but
  a crisp separation: adapters touch only the first, normalizers only the
  transition, the resolver only the last. No stage can accidentally do another's
  job.
- **Trust priority drives conflicts, not confidence.** A high-confidence but
  low-trust value should not beat the authoritative source. Confidence is
  reported for the human; trust order is what *decides*. The one nuance —
  `years_experience` prefers a *stated* value over an *inferred* one — is encoded
  explicitly rather than hidden in scores.
- **Heuristic résumé parsing, deliberately.** Resume extraction is regex/section
  heuristics, not ML — deterministic and debuggable. The tradeoff is recall on
  exotic layouts; every step is best-effort and independent so one failed
  heuristic never sinks the others.
- **Registry-based plugin detection.** Detection resolves ambiguity (GitHub JSON
  vs generic ATS JSON) by trust priority, keeping it deterministic.
- **No database, local files only** (per spec). The pipeline is pure and
  reproducible; persistence would be an outer-layer concern, not a core one.
- **Curated skill catalog over an embedding model.** Explainable and
  zero-dependency-at-runtime; the tradeoff is manual catalog maintenance, eased
  by the RapidFuzz fuzzy fallback.

---

## Future improvements

- **Multi-candidate batches & cross-file entity resolution** — the clustering
  layer already supports it (`cluster_fragments`); the CLI/API currently surface
  the primary candidate.
- **Per-source phone region inference** from location instead of a single default.
- **Config schema versioning** and a JSON-Schema export for projection configs.
- **Pluggable skill ontology** loaded from data files (or an embedding-based
  matcher behind the same interface).
- **Streaming / async ingestion** for large CSV batches.
- **Richer experience/education parsing** (bullet descriptions, seniority
  inference) and gap detection.
- **Confidence calibration** against labelled ground-truth data.
```
