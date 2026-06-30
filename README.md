# Candidate Transformer

A configurable, **deterministic** multi-source candidate data platform — a Python
transformation engine plus a production-grade engineering console (React) that
visualizes it.

The system ingests candidate information from heterogeneous sources (resume PDF,
recruiter CSV, ATS export, GitHub profile, recruiter notes), folds them into
**one canonical profile**, resolves conflicts by explicit policy, tracks full
**provenance**, assigns **explainable confidence** scores, validates the output,
and supports **runtime-configurable output projection** — all from local files,
with no database.

> This is a data-platform engine, **not** an AI/LLM project, a resume builder, or
> a job portal. Every decision it makes is reproducible, auditable, and explained.

```
┌──────────────────────────────────────────────────────────────────────────┐
│  frontend/  — React + TypeScript engineering console (Stripe/Linear-style) │
│      ▲  REST over /api (Vite proxy → FastAPI, no CORS, no backend change)   │
│      │                                                                      │
│  candidate-transformer/  — Python engine + FastAPI + Typer CLI             │
│      adapters → normalizers → merge → projection → validation              │
└──────────────────────────────────────────────────────────────────────────┘
```

| Layer | Path | Stack | Docs |
|---|---|---|---|
| **Backend engine** | [`candidate-transformer/`](candidate-transformer/) | Python 3.12 · FastAPI · Pydantic v2 · Typer · pandas · RapidFuzz · PyMuPDF | [backend README](candidate-transformer/README.md) |
| **Frontend console** | [`frontend/`](frontend/) | Vite · React 18 · TypeScript · Tailwind · React Query · Zustand | [frontend README](frontend/README.md) |

---

## Preview

The engineering console — 12-stage ETL pipeline, processing metrics, canonical
candidate, conflict resolution, and live logs:

![console](frontend/docs/preview.png)

Per-field explainability drawer — confidence breakdown, source provenance, and a
deterministic decision summary for **every** value in the record:

![explainability](frontend/docs/explainability.png)

---

## What it does

A messy candidate scattered across five sources — with deliberate disagreements
(different name forms, headlines, years of experience, an extra email, a stale
location) — is reconciled into a single trustworthy record, and **every choice is
explained**.

```
 Source Files → Source Detection → Adapters → Extraction → Canonical Mapping
   → Normalization → Deduplication → Conflict Resolution → Confidence
   → Provenance → Canonical Record → Projection → Validation → Output JSON
```

### Design principles

| Principle | How it shows up |
|---|---|
| **Deterministic** | No randomness anywhere. Confidence is arithmetic; conflicts resolve by a fixed trust order; identical inputs → byte-identical output. |
| **Explainable** | Every value carries provenance + a confidence breakdown string (`0.90 base (Resume) +0.05 agreement −0.10 conflict = 0.85`). |
| **Modular** | Adapters only *extract*; normalizers only *clean*; the resolver only *merges*; the projection engine only *reshapes*. |
| **Extensible** | A new source is one class + one registration — detection, merging, confidence, provenance and projection pick it up for free. |
| **Robust** | Missing resume, corrupt PDF, malformed CSV, bad phone, unknown country: log a warning and continue, never crash. |

---

## The engine (`candidate-transformer/`)

Clean architecture, ~3,200 LOC, **90 passing tests**.

- **Adapters** (`adapters/`) — one class per source behind a single
  `SourceAdapter` contract, plus a registry with trust-priority auto-detection.
- **Normalizers** (`normalizers/`) — phone → E.164, email cleanup, dates →
  `YYYY-MM`, country → ISO-3166, skills → canonical (catalog + RapidFuzz).
- **Merge** (`merge/`) — documented per-field policies, deterministic conflict
  resolution by trust order (`Resume → CSV → ATS → GitHub → Notes`), an
  explainable confidence engine, and union-find deduplication.
- **Projection** (`projection/`) — runtime, config-driven output shaping with a
  path grammar (`emails[0]`, `skills[].name`, `location.country_code`).
- **Validation** (`validation/`) — required fields, types, nested paths.
- **Interfaces** — Typer **CLI** (`cli.py`) and **FastAPI** (`main.py`).

```bash
cd candidate-transformer
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python -m pytest                                    # 90 tests
uvicorn main:app --port 8000                        # HTTP API
```

CLI:

```bash
python cli.py transform \
  --resume sample_inputs/resume.pdf \
  --csv    sample_inputs/recruiter.csv \
  --config configs/recruiter_view.json \
  --output outputs/priya.json
```

---

## The console (`frontend/`)

A premium internal engineering tool (Stripe Dashboard / Linear / Vercel
aesthetic): minimal, information-dense, neutral palette with a single blue
accent. Three flagship features:

1. **Interactive transformation flow** — a 12-stage ETL DAG (Airflow/Dagster
   style) that animates stage-by-stage with real per-phase timings, hover detail
   panels, click-to-expand metrics, and a production-log timeline mode.
2. **Field explainability drawer** — every value is clickable: confidence meter,
   a four-term stacked breakdown, per-source provenance, transformation history,
   conflict resolution, normalization modules, the exact merge policy, a raw
   provenance developer view, and a **deterministic** (non-AI) decision summary.
3. **Processing intelligence dashboard** — Stripe-style metric cards plus a
   detailed report with conflict resolution and warnings/recovery.

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173 (proxies /api → :8000)
```

### Backend integration — no logic changed

The console is a pure interface over the existing FastAPI backend. The **only**
backend addition is one *projection config file*
([`configs/explainability.json`](candidate-transformer/configs/explainability.json))
— pure configuration consumed by the existing, unmodified projection engine (its
intended runtime extension point) to surface confidence + provenance for the
explainability views. CORS is avoided entirely via a Vite dev proxy, so the
browser only ever makes same-origin requests.

---

## Repository layout

```
Aryan_Eightfold/
├── candidate-transformer/      # Python engine + FastAPI + CLI
│   ├── app/                    #   adapters · normalizers · merge · projection · …
│   ├── configs/                #   default · recruiter_view · interview_view · explainability
│   ├── sample_inputs/          #   one candidate across 5 sources (with conflicts)
│   ├── tests/                  #   90 pytest tests
│   ├── cli.py · main.py        #   CLI + HTTP API
│   └── README.md
├── frontend/                   # React + TypeScript engineering console
│   ├── src/                    #   components · hooks · services · store · lib · types
│   ├── docs/                   #   preview screenshots
│   └── README.md
└── README.md                   # ← you are here
```

---

## End-to-end quick start

```bash
# 1) Backend
cd candidate-transformer
pip install -r requirements.txt
uvicorn main:app --port 8000

# 2) Frontend (new terminal)
cd frontend
npm install
npm run dev
```

Open http://localhost:5173, drag in the bundled samples from
`candidate-transformer/sample_inputs/`, and click **Run Transformation**.

---

## License

Internal engineering project — provided as-is for evaluation.
