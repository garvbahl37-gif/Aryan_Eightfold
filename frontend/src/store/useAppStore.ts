import { create } from "zustand";
import type { CandidateDocument } from "@/types/api";
import type { ResolvedField, SlotKey } from "@/types/domain";

export interface UploadedFile {
  slot: SlotKey;
  file: File;
  name: string;
  size: number;
  ext: string;
}

export interface RunResult {
  /** Projection produced with the user-selected config (the "output"). */
  selectedDoc: CandidateDocument;
  /** Full canonical projection with confidence + provenance (drives explainability). */
  explainDoc: CandidateDocument;
  logs: string[];
  completedAt: number;
  configName: string;
  /** Total candidates the pipeline produced (usually 1). */
  candidateCount: number;
}

export type CandidateTab = "overview" | "experience" | "education" | "skills" | "output";
export type PipelineMode = "flow" | "timeline";

interface AppState {
  files: Record<SlotKey, UploadedFile | null>;
  config: string;
  region: string;

  result: RunResult | null;
  completedAt: number | null;

  candidateTab: CandidateTab;
  pipelineMode: PipelineMode;
  drawerField: ResolvedField | null;
  logsOpen: boolean;

  setFile: (slot: SlotKey, file: File) => void;
  removeFile: (slot: SlotKey) => void;
  setConfig: (config: string) => void;
  setRegion: (region: string) => void;
  setResult: (result: RunResult) => void;
  reset: () => void;

  setCandidateTab: (tab: CandidateTab) => void;
  setPipelineMode: (mode: PipelineMode) => void;
  openField: (field: ResolvedField | null) => void;
  closeDrawer: () => void;
  toggleLogs: () => void;
}

const EMPTY_FILES: Record<SlotKey, UploadedFile | null> = {
  resume: null,
  csv: null,
  ats: null,
  github: null,
  notes: null,
};

export const useAppStore = create<AppState>((set) => ({
  files: { ...EMPTY_FILES },
  config: "default",
  region: "IN",

  result: null,
  completedAt: null,

  candidateTab: "overview",
  pipelineMode: "flow",
  drawerField: null,
  logsOpen: true,

  setFile: (slot, file) =>
    set((s) => ({
      files: {
        ...s.files,
        [slot]: {
          slot,
          file,
          name: file.name,
          size: file.size,
          ext: file.name.split(".").pop()?.toLowerCase() ?? "",
        },
      },
    })),

  removeFile: (slot) => set((s) => ({ files: { ...s.files, [slot]: null } })),
  setConfig: (config) => set({ config }),
  setRegion: (region) => set({ region }),

  setResult: (result) => set({ result, completedAt: result.completedAt, candidateTab: "overview" }),

  reset: () =>
    set({
      files: { ...EMPTY_FILES },
      result: null,
      completedAt: null,
      drawerField: null,
      candidateTab: "overview",
      pipelineMode: "flow",
    }),

  setCandidateTab: (candidateTab) => set({ candidateTab }),
  setPipelineMode: (pipelineMode) => set({ pipelineMode }),
  openField: (drawerField) => set({ drawerField }),
  closeDrawer: () => set({ drawerField: null }),
  toggleLogs: () => set((s) => ({ logsOpen: !s.logsOpen })),
}));

/** Slots that currently have a file, in display order. */
export const SLOT_ORDER: SlotKey[] = ["resume", "csv", "ats", "github", "notes"];
