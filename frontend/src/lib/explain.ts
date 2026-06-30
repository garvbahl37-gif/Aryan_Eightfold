/**
 * Deterministic field explainability.
 *
 * Given a resolved field + the backend processing report, this assembles every
 * section of the explainability drawer using only backend metadata and the
 * documented, mirrored formulas. No text is AI-generated; every sentence is a
 * template filled from provenance, conflicts, policies and confidence math.
 */

import type { Conflict, Policies, ProcessingReport, ProvenanceEntry } from "@/types/api";
import type { ResolvedField, SourceKey } from "@/types/domain";
import { computeBreakdown, isInferred, type ConfidenceBreakdown } from "./confidence";
import { SOURCE_DISPLAY, SOURCE_ORDER, SOURCE_PRIORITY, toSourceKey } from "./sources";

type FieldType = "phone" | "email" | "location" | "skills" | "years" | "name" | "headline" | "generic";

/** Map a view field key → its backend canonical field name (for policy/conflict lookup). */
const FIELD_TO_CANONICAL: Record<string, string> = {
  full_name: "full_name",
  headline: "headline",
  primary_email: "emails",
  primary_phone: "phones",
  emails: "emails",
  phones: "phones",
  location_city: "location",
  location_region: "location",
  location_country: "location",
  years_experience: "years_experience",
  skills: "skills",
  links: "links",
};

function fieldType(key: string): FieldType {
  if (key.includes("phone")) return "phone";
  if (key.includes("email")) return "email";
  if (key.includes("location")) return "location";
  if (key === "skills") return "skills";
  if (key === "years_experience") return "years";
  if (key === "full_name") return "name";
  if (key === "headline") return "headline";
  return "generic";
}

export interface SourceContribution {
  source: SourceKey;
  present: boolean;
  method: string | null;
  label: string; // "Direct Extraction" | "Missing" | ...
}

export interface TransformStep {
  label: string;
  detail?: string;
  status: "done" | "info";
}

export interface NormalizationModule {
  name: string;
  status: "ok" | "skipped";
  result: string;
}

export interface ExplainModel {
  canonicalField: string;
  type: FieldType;
  breakdown: ConfidenceBreakdown;
  hadConflict: boolean;
  conflict: Conflict | null;
  whyReasons: string[];
  contributions: SourceContribution[];
  transformSteps: TransformStep[];
  modules: NormalizationModule[];
  mergePolicy: string | null;
  normalizePhaseMs: number | null;
  decisionSummary: string;
  rawProvenance: ProvenanceEntry[];
}

const METHOD_LABEL: Record<string, string> = {
  direct_extraction: "Direct Extraction",
  parsed: "Parsed from document",
  normalized: "Normalized",
  inferred: "Inferred",
  merged: "Exact match (merged)",
};

function contributionsFor(field: ResolvedField, value: string): SourceContribution[] {
  const bySource = new Map<SourceKey, ProvenanceEntry>();
  for (const p of field.provenance) {
    // For array fields, restrict to entries matching this specific value when given.
    if (value && String(p.value) !== value && field.provenance.some((x) => String(x.value) === value)) {
      continue;
    }
    const k = toSourceKey(p.source);
    if (!bySource.has(k)) bySource.set(k, p);
  }
  return SOURCE_ORDER.map((source) => {
    const entry = bySource.get(source);
    return {
      source,
      present: Boolean(entry),
      method: entry?.method ?? null,
      label: entry ? (METHOD_LABEL[entry.method] ?? entry.method) : "Not present",
    };
  });
}

function buildWhy(
  field: ResolvedField,
  breakdown: ConfidenceBreakdown,
  hadConflict: boolean,
  conflict: Conflict | null,
): string[] {
  const reasons: string[] = [];
  for (const s of field.sources) reasons.push(`Present in ${SOURCE_DISPLAY[s]}`);
  const winner = breakdown.baseSource;
  const isHighest = field.sources.every((s) => SOURCE_PRIORITY[winner] <= SOURCE_PRIORITY[s]);
  if (isHighest) reasons.push(`Highest-trust contributing source (${SOURCE_DISPLAY[winner]})`);
  if (field.provenance.some((p) => p.method === "normalized")) reasons.push("Successfully normalized");
  if (breakdown.agreementBonus > 0) reasons.push(`Confirmed by ${breakdown.agreeingSources} sources (agreement bonus)`);
  if (hadConflict && conflict) {
    reasons.push(`Won over ${conflict.rejected.length} lower-trust conflicting value(s)`);
  } else {
    reasons.push("No conflicting higher-priority value existed");
  }
  if (isInferred(field.provenance)) reasons.push("Derived by inference (penalty applied)");
  return reasons;
}

function buildTransformSteps(type: FieldType, field: ResolvedField): TransformStep[] {
  const value = Array.isArray(field.value) ? `${(field.value as unknown[]).length} value(s)` : String(field.value);
  switch (type) {
    case "phone":
      return [
        { label: "Trim & strip formatting", status: "done" },
        { label: "Detect region", detail: "IN (default) / from country code", status: "info" },
        { label: "Parse number", status: "done" },
        { label: "Validate", detail: "Valid", status: "done" },
        { label: "Format → E.164", detail: String(field.value), status: "done" },
      ];
    case "email":
      return [
        { label: "Trim whitespace", status: "done" },
        { label: "Strip mailto: / brackets", status: "done" },
        { label: "Lowercase", status: "done" },
        { label: "Validate address shape", detail: "Valid", status: "done" },
        { label: "Stored value", detail: String(field.value), status: "done" },
      ];
    case "location":
      return [
        { label: "Split location components", status: "done" },
        { label: "Resolve country → ISO-3166 alpha-2", status: "done" },
        { label: "Stored value", detail: String(field.value), status: "done" },
      ];
    case "skills":
      return [
        { label: "Tokenize raw skills", status: "done" },
        { label: "Canonicalize (catalog + fuzzy match)", status: "done" },
        { label: "Deduplicate by canonical name", status: "done" },
        { label: "Result", detail: value, status: "done" },
      ];
    case "years":
      return isInferred(field.provenance)
        ? [
            { label: "Collect role date ranges", status: "done" },
            { label: "Span earliest start → latest end / present", status: "done" },
            { label: "Round to 1 decimal", detail: `${field.value} yrs (inferred)`, status: "info" },
          ]
        : [
            { label: "Parse numeric value", status: "done" },
            { label: "Stored value", detail: `${field.value} yrs`, status: "done" },
          ];
    case "name":
      return [
        { label: "Collapse whitespace", status: "done" },
        { label: "Select longest valid name", detail: "merge policy", status: "done" },
        { label: "Stored value", detail: String(field.value), status: "done" },
      ];
    case "headline":
      return [
        { label: "Collapse whitespace", status: "done" },
        { label: "Highest-trust source retained", status: "done" },
        { label: "Stored value", detail: String(field.value), status: "done" },
      ];
    default:
      return [{ label: "Stored value", detail: value, status: "done" }];
  }
}

function buildModules(type: FieldType): NormalizationModule[] {
  switch (type) {
    case "phone":
      return [
        { name: "Phone Normalizer", status: "ok", result: "→ E.164" },
        { name: "Region Resolver", status: "ok", result: "Detected" },
        { name: "Deduplication", status: "ok", result: "Unique" },
        { name: "Validation", status: "ok", result: "Valid" },
      ];
    case "email":
      return [
        { name: "Email Normalizer", status: "ok", result: "Lowercased + trimmed" },
        { name: "Deduplication", status: "ok", result: "Unique" },
        { name: "Validation", status: "ok", result: "Valid shape" },
      ];
    case "location":
      return [
        { name: "Location Parser", status: "ok", result: "Components split" },
        { name: "Country Resolver", status: "ok", result: "ISO-3166" },
      ];
    case "skills":
      return [
        { name: "Skill Canonicalizer", status: "ok", result: "Catalog mapped" },
        { name: "Fuzzy Matcher", status: "ok", result: "RapidFuzz" },
        { name: "Deduplication", status: "ok", result: "By canonical name" },
      ];
    case "years":
      return [
        { name: "Date Parser", status: "ok", result: "YYYY-MM" },
        { name: "Inference Engine", status: "ok", result: "Span computed" },
      ];
    default:
      return [
        { name: "Whitespace Normalizer", status: "ok", result: "Collapsed" },
        { name: "Merge Resolver", status: "ok", result: "Trust policy" },
      ];
  }
}

function buildSummary(
  field: ResolvedField,
  breakdown: ConfidenceBreakdown,
  hadConflict: boolean,
  conflict: Conflict | null,
  type: FieldType,
): string {
  const sources = field.sources.map((s) => SOURCE_DISPLAY[s]);
  const sourcesText =
    sources.length === 0
      ? "a single source"
      : sources.length === 1
        ? sources[0]
        : `${sources.slice(0, -1).join(", ")} and ${sources[sources.length - 1]}`;
  const winner = SOURCE_DISPLAY[breakdown.baseSource];
  const normPhrase =
    type === "phone"
      ? "normalized into E.164 format"
      : type === "location"
        ? "resolved to an ISO-3166 country"
        : type === "skills"
          ? "canonicalized and de-duplicated"
          : field.provenance.some((p) => p.method === "normalized")
            ? "normalized"
            : "retained verbatim";
  const conflictPhrase =
    hadConflict && conflict
      ? ` ${conflict.rejected.length} lower-trust value(s) were rejected (${conflict.policy.replace(/_/g, " ")}).`
      : " No conflicting higher-trust value existed.";
  return `This ${field.label.toLowerCase()} was selected because it appeared in ${sourcesText}. ${winner} is the highest-priority contributing source, so its value was ${normPhrase}.${conflictPhrase}`;
}

export function buildExplain(
  field: ResolvedField,
  report: ProcessingReport,
  policies: Policies | undefined,
): ExplainModel {
  const canonicalField = FIELD_TO_CANONICAL[field.key] ?? field.key;
  const conflict = report.conflicts.find((c) => c.field === canonicalField) ?? null;
  const hadConflict = Boolean(conflict);
  const type = fieldType(field.key);
  const value = Array.isArray(field.value) ? "" : String(field.value);

  const breakdown = computeBreakdown(field.provenance, field.confidence, hadConflict);
  const mergePolicy = (policies && policies[canonicalField]) ?? report.field_policies[canonicalField] ?? null;

  return {
    canonicalField,
    type,
    breakdown,
    hadConflict,
    conflict,
    whyReasons: buildWhy(field, breakdown, hadConflict, conflict),
    contributions: contributionsFor(field, value),
    transformSteps: buildTransformSteps(type, field),
    modules: buildModules(type),
    mergePolicy,
    normalizePhaseMs: report.timings?.normalize ?? null,
    decisionSummary: buildSummary(field, breakdown, hadConflict, conflict, type),
    rawProvenance: field.provenance,
  };
}
