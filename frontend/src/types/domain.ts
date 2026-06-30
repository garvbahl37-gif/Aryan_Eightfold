/**
 * Domain types — the view-friendly shapes the UI actually renders. These are
 * derived from the wire types by `lib/transformModel.ts`, decoupling components
 * from the backend's exact JSON so the projection config can change freely.
 */

import type { ProvenanceEntry } from "./api";

export type SourceKey =
  | "resume"
  | "recruiter_csv"
  | "ats_json"
  | "github"
  | "recruiter_notes"
  | "unknown";

export type StageStatus = "pending" | "running" | "complete" | "failed";

export type ConfidenceTier = "high" | "medium" | "low";

export type SlotKey = "resume" | "csv" | "ats" | "github" | "notes";

/** A normalized, fully-attributed scalar field for the canonical views. */
export interface ResolvedField<T = unknown> {
  key: string;
  label: string;
  value: T;
  confidence: number | null;
  provenance: ProvenanceEntry[];
  /** Sources that contributed, normalized to canonical keys (deduped, ordered). */
  sources: SourceKey[];
}

export interface SkillItem {
  name: string;
  sources: SourceKey[];
  confidence: number | null;
}

export interface ExperienceItem {
  company: string | null;
  title: string | null;
  start_date: string | null;
  end_date: string | null;
  is_current: boolean;
  description: string | null;
}

export interface EducationItem {
  institution: string | null;
  degree: string | null;
  field_of_study: string | null;
  start_date: string | null;
  end_date: string | null;
}

export interface CanonicalCandidate {
  candidateId: string | null;
  fullName: ResolvedField<string> | null;
  headline: ResolvedField<string> | null;
  primaryEmail: ResolvedField<string> | null;
  primaryPhone: ResolvedField<string> | null;
  emails: ResolvedField<string[]> | null;
  phones: ResolvedField<string[]> | null;
  locationCity: ResolvedField<string> | null;
  locationRegion: ResolvedField<string> | null;
  locationCountry: ResolvedField<string> | null;
  yearsExperience: ResolvedField<number> | null;
  skillsField: ResolvedField<string[]> | null;
  skills: SkillItem[];
  links: ResolvedField<string[]> | null;
  experience: ExperienceItem[];
  education: EducationItem[];
  overallConfidence: number;
}
