import { useMutation } from "@tanstack/react-query";
import { transformerApi } from "@/services/transformerApi";
import { useAppStore } from "@/store/useAppStore";
import type { TransformFiles } from "@/types/api";
import type { RunResult } from "@/store/useAppStore";

/**
 * Runs the pipeline. Two deterministic projections are fetched in parallel:
 *   1. the user-selected config  → the visible "projection output"
 *   2. the explainability config → full confidence + provenance for the
 *      canonical views, metrics, pipeline and explainability drawer
 * Both describe the same pipeline run; only the projection layer differs.
 */
export function useTransform() {
  const setResult = useAppStore((s) => s.setResult);

  return useMutation({
    mutationKey: ["transform"],
    mutationFn: async (args: { files: TransformFiles; config: string; region: string }) => {
      const { files, config, region } = args;
      const [selected, explain] = await Promise.all([
        transformerApi.transform({ files, config, region }),
        config === "explainability"
          ? null
          : transformerApi.transform({ files, config: "explainability", region }),
      ]);
      const explainResp = explain ?? selected;

      const selectedDoc = selected.candidates[0];
      const explainDoc = explainResp.candidates[0];
      if (!selectedDoc || !explainDoc) {
        throw new Error("Pipeline returned no candidate. Check that at least one source has data.");
      }

      const result: RunResult = {
        selectedDoc,
        explainDoc,
        logs: explainResp.logs ?? selected.logs ?? [],
        completedAt: Date.now(),
        configName: config,
        candidateCount: explainResp.candidates.length,
      };
      return result;
    },
    onSuccess: (result) => setResult(result),
  });
}
