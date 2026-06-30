import type { SlotKey } from "@/types/domain";

export interface SlotDef {
  key: SlotKey;
  label: string;
  /** lucide icon name */
  icon: string;
  accept: string[]; // allowed extensions (lowercase, no dot)
  hint: string;
  sample: string; // matching bundled sample filename (for the hint)
}

export const SLOTS: SlotDef[] = [
  { key: "resume", label: "Resume", icon: "FileText", accept: ["pdf", "txt", "md"], hint: "PDF / TXT", sample: "resume.pdf" },
  { key: "csv", label: "Recruiter CSV", icon: "Sheet", accept: ["csv"], hint: "CSV", sample: "recruiter.csv" },
  { key: "ats", label: "ATS Export", icon: "Braces", accept: ["json"], hint: "JSON", sample: "ats_profile.json" },
  { key: "github", label: "GitHub Profile", icon: "Github", accept: ["json"], hint: "JSON", sample: "github_profile.json" },
  { key: "notes", label: "Recruiter Notes", icon: "StickyNote", accept: ["txt", "md"], hint: "TXT", sample: "priya.notes.txt" },
];

export function extOf(name: string): string {
  return name.split(".").pop()?.toLowerCase() ?? "";
}

export function acceptAttr(accept: string[]): string {
  return accept.map((e) => `.${e}`).join(",");
}

export function validateFile(slot: SlotDef, file: File): string | null {
  const ext = extOf(file.name);
  if (!slot.accept.includes(ext)) {
    return `${slot.label} expects ${slot.accept.map((e) => "." + e).join(" / ")} — got .${ext || "?"}`;
  }
  if (file.size > 10 * 1024 * 1024) return "File exceeds 10 MB limit";
  return null;
}

export function humanSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
