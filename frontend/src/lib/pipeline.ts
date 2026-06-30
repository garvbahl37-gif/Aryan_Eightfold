/**
 * Pipeline visualization model.
 *
 * Defines the 12 conceptual ETL stages and maps each onto the backend's real
 * timing phases (extract / normalize / cluster / merge / project / validate) and
 * processing-report data. Several conceptual stages belong to one backend phase
 * (e.g. Conflict Resolution + Confidence + Provenance all run inside `merge`);
 * we make that grouping explicit rather than fabricating separate timings.
 */

import type { ProcessingReport, ValidationReport } from "@/types/api";
import type { StageStatus } from "@/types/domain";
import { TRUST_CHAIN } from "./sources";

export type PhaseKey = "extract" | "normalize" | "cluster" | "merge" | "project" | "validate";

export interface StageDef {
  id: string;
  title: string;
  /** lucide-react icon name */
  icon: string;
  /** the backend timing phase this stage belongs to (null = terminal/derived) */
  phase: PhaseKey | null;
  /** short operation lines shown in the node + hover panel */
  operations: string[];
  blurb: string;
}

export const STAGES: StageDef[] = [
  {
    id: "detect",
    title: "Source Detection",
    icon: "ScanSearch",
    phase: "extract",
    operations: ["Match adapters by trust priority", "Resolve ambiguous formats"],
    blurb: "Identify which adapter handles each uploaded file.",
  },
  {
    id: "adapters",
    title: "Source Adapter Layer",
    icon: "Plug",
    phase: "extract",
    operations: ["CSV · Resume · ATS · GitHub · Notes", "Isolated, fault-tolerant parsing"],
    blurb: "Each source is parsed independently so one bad file cannot abort the run.",
  },
  {
    id: "extract",
    title: "Extraction",
    icon: "FileInput",
    phase: "extract",
    operations: ["Pull raw fields into fragments", "Flag inferred values"],
    blurb: "Emit one CandidateFragment per source — extraction only, no merging.",
  },
  {
    id: "canonical",
    title: "Canonical Mapping",
    icon: "Shuffle",
    phase: "normalize",
    operations: ["Map source fields → canonical model", "Classify links"],
    blurb: "Reshape heterogeneous fragments onto the canonical schema.",
  },
  {
    id: "normalize",
    title: "Normalization",
    icon: "Wand2",
    phase: "normalize",
    operations: [
      "Phone → E.164",
      "Country → ISO-3166",
      "Skill canonicalization",
      "Email cleanup · Date → YYYY-MM",
    ],
    blurb: "Deterministic, per-field normalizers clean every value.",
  },
  {
    id: "dedupe",
    title: "Deduplication",
    icon: "CopyCheck",
    phase: "cluster",
    operations: ["Cluster fragments per person", "Union-find on email · phone · name"],
    blurb: "Group fragments that describe the same candidate.",
  },
  {
    id: "conflict",
    title: "Conflict Resolution",
    icon: "Scale",
    phase: "merge",
    operations: ["Apply per-field merge policy", "Trust-priority tie-breaks"],
    blurb: "Reconcile disagreements by explicit, documented policy.",
  },
  {
    id: "confidence",
    title: "Confidence Engine",
    icon: "Gauge",
    phase: "merge",
    operations: ["base + agreement − conflict − inference", "Explainable 0–1 score"],
    blurb: "Assign every value a deterministic confidence score.",
  },
  {
    id: "provenance",
    title: "Provenance Engine",
    icon: "Fingerprint",
    phase: "merge",
    operations: ["Record source + method per value", "Build the provenance ledger"],
    blurb: "Track where every value came from and how it was derived.",
  },
  {
    id: "projection",
    title: "Projection Engine",
    icon: "LayoutGrid",
    phase: "project",
    operations: ["Apply the projection config", "Field selection · paths · transforms"],
    blurb: "Shape the canonical record into the requested output.",
  },
  {
    id: "validation",
    title: "Schema Validation",
    icon: "ShieldCheck",
    phase: "validate",
    operations: ["Required fields · types", "Nested paths"],
    blurb: "Verify the projected output satisfies the declared contract.",
  },
  {
    id: "profile",
    title: "Canonical Candidate Profile",
    icon: "BadgeCheck",
    phase: null,
    operations: ["One trustworthy record", "Fully attributed + scored"],
    blurb: "The merged, normalized, validated candidate.",
  },
];

export interface StageDetailRow {
  label: string;
  value: string;
  tone?: "neutral" | "success" | "warn" | "danger";
}

export interface StageRuntime extends StageDef {
  status: StageStatus;
  seconds: number | null;
  phaseShared: boolean;
  details: StageDetailRow[];
  warnings: string[];
  chain?: string[];
}

const num = (v: number | undefined | null, suffix = "") => (v == null ? "—" : `${v}${suffix}`);

/** Route a warning string to the stage most responsible for it. */
function routeWarning(stageId: string, w: string): boolean {
  const t = w.toLowerCase();
  if (stageId === "normalize")
    return /phone|country|email|date|alias|normaliz/.test(t) || /unknown/.test(t);
  if (stageId === "dedupe") return /duplicate|dedup/.test(t);
  if (stageId === "conflict") return /conflict|reject/.test(t);
  if (stageId === "adapters") return /produced no data|adapter|skipping|no adapter/.test(t);
  return false;
}

export function buildStageRuntimes(
  report: ProcessingReport,
  validation: ValidationReport,
  candidateFieldCount: number,
): StageRuntime[] {
  const timings = report.timings ?? {};
  const phaseCounts: Record<string, number> = {};
  for (const s of STAGES) if (s.phase) phaseCounts[s.phase] = (phaseCounts[s.phase] ?? 0) + 1;

  const norm = report.normalization_summary;
  const stats = report.statistics;

  return STAGES.map((s): StageRuntime => {
    const seconds = s.phase ? (timings[s.phase] ?? null) : report.total_seconds;
    const phaseShared = s.phase ? phaseCounts[s.phase] > 1 : false;

    const warnings = report.warnings.filter((w) => routeWarning(s.id, w));
    let details: StageDetailRow[] = [];
    let chain: string[] | undefined;

    switch (s.id) {
      case "detect":
        details = [
          { label: "Sources detected", value: num(report.sources_processed.length) },
          {
            label: "Failed / empty",
            value: num(report.sources_failed.length),
            tone: report.sources_failed.length ? "warn" : "neutral",
          },
        ];
        break;
      case "adapters":
        details = report.sources_processed.map((src) => ({ label: src, value: "parsed", tone: "success" }));
        if (!details.length) details = [{ label: "No sources", value: "—" }];
        break;
      case "extract":
        details = [
          { label: "Fragments", value: num(stats.fragments_clustered) },
          { label: "Sources", value: num(report.sources_processed.length) },
        ];
        break;
      case "canonical":
        details = [
          { label: "Emails mapped", value: num(norm.emails_normalized) },
          { label: "Skills mapped", value: num(norm.skills_canonicalized) },
        ];
        break;
      case "normalize":
        details = [
          { label: "Phones → E.164", value: num(norm.phones_normalized) },
          { label: "Emails cleaned", value: num(norm.emails_normalized) },
          { label: "Skills canonicalized", value: num(norm.skills_canonicalized) },
          { label: "Countries resolved", value: num(norm.locations_resolved) },
        ];
        break;
      case "dedupe":
        details = [
          { label: "Duplicates removed", value: num(stats.duplicates_removed) },
          { label: "Fragments clustered", value: num(stats.fragments_clustered) },
          ...report.dedup_details.map((d) => ({ label: d, value: "", tone: "neutral" as const })),
        ];
        break;
      case "conflict":
        chain = TRUST_CHAIN;
        details = [
          {
            label: "Conflicts resolved",
            value: num(report.conflicts.length),
            tone: report.conflicts.length ? "warn" : "success",
          },
          { label: "Merged field-values", value: num(stats.merged_field_count) },
        ];
        break;
      case "confidence":
        details = [
          { label: "Average confidence", value: `${Math.round(stats.average_confidence * 100)}%` },
          { label: "Scored values", value: num(stats.merged_field_count) },
        ];
        break;
      case "provenance":
        details = [
          { label: "Provenance entries", value: "tracked" },
          { label: "Attributed values", value: num(stats.merged_field_count) },
        ];
        break;
      case "projection":
        details = [{ label: "Output fields", value: num(candidateFieldCount) }];
        break;
      case "validation":
        details = [
          { label: "Status", value: validation.ok ? "Passed" : "Failed", tone: validation.ok ? "success" : "danger" },
          { label: "Errors", value: num(validation.error_count), tone: validation.error_count ? "danger" : "neutral" },
          { label: "Warnings", value: num(validation.warning_count), tone: validation.warning_count ? "warn" : "neutral" },
        ];
        break;
      case "profile":
        details = [
          { label: "Overall confidence", value: `${Math.round(stats.average_confidence * 100)}%`, tone: "success" },
          { label: "Total time", value: `${(report.total_seconds * 1000).toFixed(0)} ms` },
        ];
        break;
    }

    return {
      ...s,
      status: "pending",
      seconds,
      phaseShared,
      details,
      warnings,
      chain,
    };
  });
}

export interface TimelineEvent {
  offsetMs: number;
  clock: string;
  label: string;
  phase: PhaseKey | "done";
}

/** Build a production-log-style timeline from cumulative phase durations. */
export function buildTimeline(report: ProcessingReport, completedAt: number): TimelineEvent[] {
  const order: { key: PhaseKey | "done"; label: string }[] = [
    { key: "extract", label: "Source detection + extraction complete" },
    { key: "normalize", label: "Normalization complete" },
    { key: "cluster", label: "Deduplication / clustering complete" },
    { key: "merge", label: "Merge + conflict resolution complete" },
    { key: "project", label: "Projection complete" },
    { key: "validate", label: "Schema validation complete" },
  ];
  const totalMs = report.total_seconds * 1000;
  const startedAt = completedAt - totalMs;

  let cumulative = 0;
  const events: TimelineEvent[] = [
    { offsetMs: 0, clock: clockOf(startedAt), label: "Pipeline started", phase: "extract" },
  ];
  for (const o of order) {
    const phaseMs = (report.timings?.[o.key as PhaseKey] ?? 0) * 1000;
    cumulative += phaseMs;
    events.push({
      offsetMs: cumulative,
      clock: clockOf(startedAt + cumulative),
      label: o.label,
      phase: o.key,
    });
  }
  events.push({
    offsetMs: totalMs,
    clock: clockOf(completedAt),
    label: "Canonical candidate profile ready",
    phase: "done",
  });
  return events;
}

function clockOf(ms: number): string {
  const d = new Date(ms);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  const mmm = String(d.getMilliseconds()).padStart(3, "0");
  return `${hh}:${mm}:${ss}.${mmm}`;
}
