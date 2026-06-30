/**
 * Wire types — a faithful mirror of the FastAPI backend's JSON contracts.
 * These describe exactly what the network returns; richer, view-friendly
 * domain models are derived from them in `types/domain.ts`.
 */

export interface HealthInfo {
  service: string;
  version: string;
  sources: string[];
  configs: string[];
}

export type Policies = Record<string, string>;

/** A provenance record as serialized by the backend. */
export interface ProvenanceEntry {
  field: string;
  value: unknown;
  /** Enum value, e.g. "resume", "recruiter_csv". */
  source: string;
  /** e.g. "direct_extraction", "normalized", "inferred", "merged", "parsed". */
  method: string;
  timestamp: string | null;
}

/**
 * When a projection config enables confidence/provenance, each field is wrapped
 * in this envelope. Otherwise the raw value appears directly.
 */
export interface FieldEnvelope<T = unknown> {
  value: T;
  confidence?: number;
  provenance?: ProvenanceEntry[];
}

/** The projected candidate is config-shaped; values may be raw or enveloped. */
export type ProjectedCandidate = Record<string, unknown> & {
  overall_confidence?: number;
};

export interface ValidationIssue {
  path: string;
  message: string;
  severity: "error" | "warning";
}

export interface ValidationReport {
  ok: boolean;
  error_count: number;
  warning_count: number;
  issues: ValidationIssue[];
}

export interface ConflictRejected {
  source: string; // display name, e.g. "ATS JSON"
  value: unknown;
}

export interface Conflict {
  field: string;
  chosen_value: unknown;
  chosen_source: string; // display name
  rejected: ConflictRejected[];
  policy: string;
  explanation: string;
}

export interface ProcessingStatistics {
  merged_field_count: number;
  duplicates_removed: number;
  fragments_clustered: number;
  average_confidence: number;
}

export interface NormalizationSummary {
  phones_normalized: number;
  emails_normalized: number;
  skills_canonicalized: number;
  locations_resolved: number;
}

export interface ProcessingReport {
  candidate_id: string;
  sources_processed: string[];
  sources_failed: string[];
  timings: Record<string, number>; // seconds per stage
  total_seconds: number;
  statistics: ProcessingStatistics;
  dedup_details: string[];
  normalization_summary: NormalizationSummary;
  conflicts: Conflict[];
  field_policies: Record<string, string>;
  warnings: string[];
}

export interface CandidateDocument {
  candidate: ProjectedCandidate;
  validation: ValidationReport;
  processing_report: ProcessingReport;
}

export interface TransformResponse {
  candidates: CandidateDocument[];
  logs: string[];
}

/** Source files keyed by the backend's multipart field names. */
export interface TransformFiles {
  resume?: File;
  csv?: File;
  ats?: File;
  github?: File;
  notes?: File;
}
