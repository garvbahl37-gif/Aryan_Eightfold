# Candidate Transformer — Engineering Console

A production-grade frontend for the **Candidate Transformer** backend: an internal
engineering tool that visualizes a deterministic multi-source candidate
transformation pipeline. Built to feel like Stripe Dashboard / Linear / Vercel —
minimal, premium, information-dense.

> This is the **interface only**. It does not modify backend logic. The single
> backend addition is one *projection config file*
> (`configs/explainability.json`) — pure configuration consumed by the existing,
> unmodified projection engine (its intended runtime extension point), used to
> surface confidence + provenance for the explainability views.

![console](./docs/preview.png)

---

## Highlights

### 1 · Interactive Transformation Flow (ETL visualization)
A 12-stage pipeline rendered like an Airflow / Dagster DAG — not a spinner.
Stages animate **pending → running → complete** with flowing connectors, real
per-phase execution times, soft-blue pulse on the active node, green checks on
completion, and red on validation failure. Hover any node for a detail panel;
click to expand its metrics (dedup counts, conflict trust-chain, normalization
ops). A **Timeline mode** renders the run as production-style logs.

### 2 · Field Explainability Drawer
Every value in the canonical record is clickable and opens a 460px drawer:
- **Confidence meter** + **four-term breakdown** (`base + agreement − conflict −
  inference`) drawn as stacked bars, reconstructed deterministically from the
  backend's exact formula and reconciled against its reported score.
- **Why was this selected** checklist, **source provenance** (per-source ✓/✕ +
  method), **transformation history** timeline, **conflict resolution**,
  **normalization modules**, the exact **merge policy**, a copyable **developer
  view** of the raw provenance object, and a **deterministic decision summary**
  (templated from metadata — never AI-generated).

### 3 · Processing Intelligence Dashboard
Stripe-style metric cards (execution time, sources, merged fields, duplicates,
conflicts, validation, confidence) plus a detailed processing report with
conflict resolution (winner vs. struck-through rejects + explanation) and a
warnings/recovery list.

Plus: drag-&-drop upload with validation, runtime projection-config switching, a
professional JSON viewer (syntax highlight · collapse · search · copy ·
download), a live terminal logs panel, and a bottom action toolbar.

---

## Design language

| Token | Value |
|---|---|
| Surface / canvas | `#ffffff` / `#fbfbfa` |
| Neutral scale | custom `ink.50 … ink.900` |
| **Single accent** | blue `#2563eb` — buttons, progress, selection, links |
| Semantic | success green · warn amber · danger red (status only) |
| Radius | 12px cards · subtle shadows · hairline borders |
| Type | Inter (UI) · JetBrains Mono (data/logs) |
| Motion | 150ms fades/slides; no gradients, glassmorphism, or flashy color |

---

## Architecture

Feature-based, strongly typed, with a clean data flow:

```
wire types (types/api.ts)        ← exact backend JSON contracts
   ↓ derive
domain model (types/domain.ts)   ← view-friendly shapes
   ↓ build (lib/)
  transformModel · confidence · explain · pipeline · sources
   ↓ consume
services (apiClient + React Query hooks) → store (zustand) → components
```

```
src/
├── components/
│   ├── layout/       AppLayout · Header · Sidebar · Workspace · BottomToolbar
│   ├── upload/       UploadCard (drag-drop + validation)
│   ├── config/       ConfigSelector · TransformButton · PipelineSummary
│   ├── pipeline/     PipelineFlow · PipelineNode · NodeDetails · TimelineView
│   ├── metrics/      MetricCards · ProcessingReport
│   ├── candidate/    CandidatePanel · Overview · Timelines · SkillsCard · FieldRow
│   ├── explain/      ExplainabilityDrawer
│   ├── json/         JsonViewer
│   ├── logs/         PipelineLogs
│   └── common/       primitives · confidence · Drawer · Tabs · HoverCard · feedback
├── hooks/            useHealth · usePolicies · useTransform · usePipelineAnimation
├── services/         apiClient · transformerApi
├── store/            useAppStore (zustand)
├── lib/              pure logic: confidence · explain · pipeline · sources · …
└── types/            api (wire) · domain (view)
```

**State** — React Query owns server cache (health/policies/transform); Zustand
owns UI state (uploads, selected config, active tab, drawer, modes). **No
business logic in components** — it lives in `lib/` and is unit-friendly.

---

## Backend integration

| Call | Backend endpoint | Purpose |
|---|---|---|
| `useHealth` | `GET /` | Online status + version + available configs (polled) |
| `usePolicies` | `GET /policies` | Field merge policies (drawer) |
| `useTransform` | `POST /transform` ×2 | Selected-config output **+** explainability projection |

The transform runs the pipeline twice in parallel for one deterministic run:
the user's selected config drives the **projection output**, while the
`explainability` config returns full confidence + provenance to power the
canonical views and the explainability drawer. Both describe the same run; only
the projection layer differs.

**CORS-free, zero backend change:** the Vite dev server proxies same-origin
`/api/*` to `http://127.0.0.1:8000`, so the browser never makes a cross-origin
request.

Robust handling for: loading, retry, network errors, backend offline, and
validation errors — surfaced inline, never as a crash.

---

## Getting started

Run the backend first (from `../candidate-transformer`):

```bash
uvicorn main:app --host 127.0.0.1 --port 8000
```

Then the frontend:

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173  (proxies /api → :8000)
```

Drag in the bundled samples from `../candidate-transformer/sample_inputs/`
(`resume.pdf`, `recruiter.csv`, `ats_profile.json`, `github_profile.json`,
`priya.notes.txt`) and click **Run Transformation**.

```bash
npm run build        # type-check + production build
npm run typecheck    # tsc only
```

Configure the API target via `.env` (see `.env.example`) for non-default
deployments.

---

## Accessibility & quality

- Full keyboard navigation, visible blue focus rings, ARIA roles/labels on
  dialogs, tabs, meters and controls.
- TypeScript everywhere (`strict`, no unused locals/params), reusable primitives,
  no duplicated logic, custom hooks, a typed API abstraction.
- Verified end-to-end against the live backend (upload → transform → render →
  explain) with zero console errors.
```
