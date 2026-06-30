/**
 * Maps a backend CandidateDocument (projected with the explainability config)
 * into the view-friendly `CanonicalCandidate`. All envelope/raw handling lives
 * here so components never touch the raw JSON shape.
 */

import type { CandidateDocument, FieldEnvelope, ProvenanceEntry } from "@/types/api";
import type {
  CanonicalCandidate,
  EducationItem,
  ExperienceItem,
  ResolvedField,
  SkillItem,
  SourceKey,
} from "@/types/domain";
import { distinctSources } from "./confidence";
import { toSourceKey } from "./sources";

function envelope(raw: unknown): { value: unknown; confidence: number | null; provenance: ProvenanceEntry[] } {
  if (raw && typeof raw === "object" && !Array.isArray(raw) && "value" in (raw as object)) {
    const e = raw as FieldEnvelope;
    return {
      value: e.value,
      confidence: typeof e.confidence === "number" ? e.confidence : null,
      provenance: Array.isArray(e.provenance) ? e.provenance : [],
    };
  }
  return { value: raw, confidence: null, provenance: [] };
}

function field<T>(
  candidate: Record<string, unknown>,
  key: string,
  label: string,
): ResolvedField<T> | null {
  if (!(key in candidate)) return null;
  const { value, confidence, provenance } = envelope(candidate[key]);
  if (value == null || (Array.isArray(value) && value.length === 0)) return null;
  return {
    key,
    label,
    value: value as T,
    confidence,
    provenance,
    sources: distinctSources(provenance),
  };
}

/**
 * Per-skill source attribution. The backend collapses array provenance into one
 * list, but each entry retains its element value, so we can regroup by name.
 */
function buildSkills(skillsField: ResolvedField<string[]> | null): SkillItem[] {
  if (!skillsField) return [];
  const names = Array.isArray(skillsField.value) ? skillsField.value : [];
  const bySkill = new Map<string, Set<SourceKey>>();
  for (const p of skillsField.provenance) {
    const name = String(p.value ?? "");
    if (!name) continue;
    if (!bySkill.has(name)) bySkill.set(name, new Set());
    bySkill.get(name)!.add(toSourceKey(p.source));
  }
  return names.map((name) => ({
    name,
    sources: [...(bySkill.get(name) ?? new Set<SourceKey>())],
    // Per-skill confidence is not individually projected; the group score is the
    // honest, available signal. We expose it without fabricating per-skill values.
    confidence: skillsField.confidence,
  }));
}

function buildExperience(field: ResolvedField<unknown[]> | null): ExperienceItem[] {
  if (!field || !Array.isArray(field.value)) return [];
  return (field.value as Record<string, unknown>[]).map((e) => ({
    company: (e.company as string) ?? null,
    title: (e.title as string) ?? null,
    start_date: (e.start_date as string) ?? null,
    end_date: (e.end_date as string) ?? null,
    is_current: Boolean(e.is_current),
    description: (e.description as string) ?? null,
  }));
}

function buildEducation(field: ResolvedField<unknown[]> | null): EducationItem[] {
  if (!field || !Array.isArray(field.value)) return [];
  return (field.value as Record<string, unknown>[]).map((e) => ({
    institution: (e.institution as string) ?? null,
    degree: (e.degree as string) ?? null,
    field_of_study: (e.field_of_study as string) ?? null,
    start_date: (e.start_date as string) ?? null,
    end_date: (e.end_date as string) ?? null,
  }));
}

export function buildCanonical(doc: CandidateDocument): CanonicalCandidate {
  const c = doc.candidate as Record<string, unknown>;
  const idEnv = envelope(c.candidate_id);
  const skillsField = field<string[]>(c, "skills", "Skills");
  const experienceField = field<unknown[]>(c, "experience", "Experience");
  const educationField = field<unknown[]>(c, "education", "Education");

  return {
    candidateId: (idEnv.value as string) ?? null,
    fullName: field<string>(c, "full_name", "Full Name"),
    headline: field<string>(c, "headline", "Headline"),
    primaryEmail: field<string>(c, "primary_email", "Primary Email"),
    primaryPhone: field<string>(c, "primary_phone", "Primary Phone"),
    emails: field<string[]>(c, "emails", "Emails"),
    phones: field<string[]>(c, "phones", "Phones"),
    locationCity: field<string>(c, "location_city", "City"),
    locationRegion: field<string>(c, "location_region", "Region"),
    locationCountry: field<string>(c, "location_country", "Country"),
    yearsExperience: field<number>(c, "years_experience", "Years of Experience"),
    skillsField,
    skills: buildSkills(skillsField),
    links: field<string[]>(c, "links", "Links"),
    experience: buildExperience(experienceField),
    education: buildEducation(educationField),
    overallConfidence:
      typeof c.overall_confidence === "number"
        ? c.overall_confidence
        : doc.processing_report.statistics.average_confidence,
  };
}
