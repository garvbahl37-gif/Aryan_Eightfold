import type {
  HealthInfo,
  Policies,
  TransformFiles,
  TransformResponse,
} from "@/types/api";
import { api } from "./apiClient";

export interface TransformArgs {
  files: TransformFiles;
  config: string;
  region?: string;
}

export const transformerApi = {
  health: () => api.get<HealthInfo>("/"),

  policies: () => api.get<Policies>("/policies"),

  config: (name: string) => api.get<Record<string, unknown>>(`/configs/${name}`),

  transform: ({ files, config, region = "IN" }: TransformArgs) => {
    const form = new FormData();
    form.append("config", config);
    form.append("region", region);
    // Field names must match the backend's UploadFile parameter names exactly.
    if (files.resume) form.append("resume", files.resume);
    if (files.csv) form.append("csv", files.csv);
    if (files.ats) form.append("ats", files.ats);
    if (files.github) form.append("github", files.github);
    if (files.notes) form.append("notes", files.notes);
    return api.postForm<TransformResponse>("/transform", form);
  },
};
