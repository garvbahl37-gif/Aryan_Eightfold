import { Play } from "lucide-react";
import { Button } from "@/components/common/primitives";
import { SLOT_ORDER, useAppStore } from "@/store/useAppStore";
import { useTransform } from "@/hooks/useTransform";
import type { TransformFiles } from "@/types/api";

export function TransformButton({ onError }: { onError: (msg: string, offline: boolean) => void }) {
  const files = useAppStore((s) => s.files);
  const config = useAppStore((s) => s.config);
  const region = useAppStore((s) => s.region);
  const transform = useTransform();

  const hasFiles = SLOT_ORDER.some((slot) => files[slot]);

  const run = () => {
    onError("", false); // clear any previous error on a fresh run
    const payload: TransformFiles = {
      resume: files.resume?.file,
      csv: files.csv?.file,
      ats: files.ats?.file,
      github: files.github?.file,
      notes: files.notes?.file,
    };
    transform.mutate(
      { files: payload, config, region },
      {
        onError: (err) => {
          const offline = err instanceof Error && err.name === "NetworkError";
          const apiDetail = (err as { detail?: string }).detail;
          onError(offline ? "Backend is unreachable." : apiDetail ?? (err as Error).message, offline);
        },
      },
    );
  };

  return (
    <Button
      size="lg"
      variant="primary"
      className="w-full"
      onClick={run}
      loading={transform.isPending}
      disabled={!hasFiles}
      icon={!transform.isPending ? <Play className="h-4 w-4" /> : undefined}
    >
      {transform.isPending ? "Running pipeline…" : "Run Transformation"}
    </Button>
  );
}
