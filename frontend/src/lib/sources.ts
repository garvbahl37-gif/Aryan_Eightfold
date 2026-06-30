/**
 * Source identity + trust model.
 *
 * These constants deterministically mirror the backend's `provenance.py`
 * (SOURCE_BASE_CONFIDENCE / SOURCE_PRIORITY). They are used only to *reconstruct
 * and explain* the backend's decisions — never to invent them. The backend
 * remains the single source of truth; this is the documented, identical formula.
 */

import type { SourceKey } from "@/types/domain";

export const SOURCE_ORDER: SourceKey[] = [
  "resume",
  "recruiter_csv",
  "ats_json",
  "github",
  "recruiter_notes",
];

export const SOURCE_DISPLAY: Record<SourceKey, string> = {
  resume: "Resume",
  recruiter_csv: "Recruiter CSV",
  ats_json: "ATS JSON",
  github: "GitHub",
  recruiter_notes: "Recruiter Notes",
  unknown: "Unknown",
};

export const SOURCE_SHORT: Record<SourceKey, string> = {
  resume: "Resume",
  recruiter_csv: "CSV",
  ats_json: "ATS",
  github: "GitHub",
  recruiter_notes: "Notes",
  unknown: "—",
};

/** Base trust weight each source contributes to a field (0..1). */
export const SOURCE_BASE_CONFIDENCE: Record<SourceKey, number> = {
  resume: 0.9,
  recruiter_csv: 0.85,
  ats_json: 0.8,
  github: 0.75,
  recruiter_notes: 0.6,
  unknown: 0.5,
};

/** Conflict-resolution priority — lower wins. */
export const SOURCE_PRIORITY: Record<SourceKey, number> = {
  resume: 0,
  recruiter_csv: 1,
  ats_json: 2,
  github: 3,
  recruiter_notes: 4,
  unknown: 9,
};

const DISPLAY_TO_KEY: Record<string, SourceKey> = Object.fromEntries(
  (Object.entries(SOURCE_DISPLAY) as [SourceKey, string][]).map(([k, v]) => [v.toLowerCase(), k]),
);

/**
 * Normalize any backend source label (enum value like "recruiter_csv" or display
 * name like "Recruiter CSV") to a canonical SourceKey.
 */
export function toSourceKey(raw: string | null | undefined): SourceKey {
  if (!raw) return "unknown";
  const v = String(raw).trim();
  if (v.toLowerCase() in DISPLAY_TO_KEY) return DISPLAY_TO_KEY[v.toLowerCase()];
  const lower = v.toLowerCase();
  if (lower in SOURCE_DISPLAY) return lower as SourceKey;
  return "unknown";
}

export function sourceDisplay(raw: string | SourceKey): string {
  return SOURCE_DISPLAY[toSourceKey(raw as string)] ?? raw;
}

/** Trust priority order rendered as a chain, e.g. for the merge-policy view. */
export const TRUST_CHAIN = SOURCE_ORDER.map((s) => SOURCE_DISPLAY[s]);
