/**
 * Deterministic confidence reconstruction.
 *
 * The backend returns the *final* confidence per field plus its full provenance.
 * For the explainability panel we recompute the four-term breakdown using the
 * backend's exact, documented formula (mirrored from `merge/confidence.py`):
 *
 *   score = base(source) + agreement_bonus − conflict_penalty − inference_penalty
 *
 * This is reconstruction from backend metadata, not invention — and we surface
 * the residual against the backend's reported score so any drift is visible.
 */

import type { ConfidenceTier, SourceKey } from "@/types/domain";
import type { ProvenanceEntry } from "@/types/api";
import { SOURCE_BASE_CONFIDENCE, SOURCE_PRIORITY, toSourceKey } from "./sources";

export const AGREEMENT_BONUS_PER_SOURCE = 0.05;
export const MAX_AGREEMENT_BONUS = 0.1;
export const CONFLICT_PENALTY = 0.1;
export const INFERENCE_PENALTY = 0.15;

export interface ConfidenceBreakdown {
  base: number;
  baseSource: SourceKey;
  agreementBonus: number;
  agreeingSources: number;
  conflictPenalty: number;
  inferencePenalty: number;
  reconstructed: number;
  reported: number | null;
  /** True when reconstruction matches the backend's reported score (±0.001). */
  exact: boolean;
}

const clamp = (v: number) => Math.max(0, Math.min(1, Math.round(v * 10000) / 10000));

/** Pick the winning (primary) source: provenance is ordered winner-first. */
function primarySource(provenance: ProvenanceEntry[]): SourceKey {
  if (!provenance.length) return "unknown";
  return [...provenance]
    .map((p) => toSourceKey(p.source))
    .sort((a, b) => SOURCE_PRIORITY[a] - SOURCE_PRIORITY[b])[0];
}

export function distinctSources(provenance: ProvenanceEntry[]): SourceKey[] {
  const seen = new Set<SourceKey>();
  const out: SourceKey[] = [];
  for (const p of provenance) {
    const k = toSourceKey(p.source);
    if (!seen.has(k)) {
      seen.add(k);
      out.push(k);
    }
  }
  return out.sort((a, b) => SOURCE_PRIORITY[a] - SOURCE_PRIORITY[b]);
}

export function isInferred(provenance: ProvenanceEntry[]): boolean {
  // A field is inferred when its winning entry was produced by inference.
  const winner = primarySource(provenance);
  const entry = provenance.find((p) => toSourceKey(p.source) === winner);
  return entry?.method === "inferred";
}

export function computeBreakdown(
  provenance: ProvenanceEntry[],
  reported: number | null,
  hadConflict: boolean,
): ConfidenceBreakdown {
  const sources = distinctSources(provenance);
  const baseSource = sources[0] ?? "unknown";
  const base = SOURCE_BASE_CONFIDENCE[baseSource];

  const extraAgreers = Math.max(0, sources.length - 1);
  const agreementBonus = Math.min(extraAgreers * AGREEMENT_BONUS_PER_SOURCE, MAX_AGREEMENT_BONUS);
  const conflictPenalty = hadConflict ? CONFLICT_PENALTY : 0;
  const inferencePenalty = isInferred(provenance) ? INFERENCE_PENALTY : 0;

  const reconstructed = clamp(base + agreementBonus - conflictPenalty - inferencePenalty);
  const exact = reported == null ? true : Math.abs(reconstructed - reported) < 0.001;

  return {
    base,
    baseSource,
    agreementBonus,
    agreeingSources: sources.length,
    conflictPenalty,
    inferencePenalty,
    reconstructed,
    reported,
    exact,
  };
}

export function confidenceTier(score: number | null): ConfidenceTier {
  if (score == null) return "low";
  if (score >= 0.85) return "high";
  if (score >= 0.65) return "medium";
  return "low";
}

export function confidencePct(score: number | null): string {
  if (score == null) return "—";
  return `${Math.round(score * 100)}%`;
}
