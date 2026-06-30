import { CircleSlash, FileCheck2 } from "lucide-react";
import { Icon } from "@/components/common/Icon";
import { SectionLabel } from "@/components/common/primitives";
import { SLOTS } from "@/lib/slots";
import { SLOT_ORDER, useAppStore } from "@/store/useAppStore";

export function PipelineSummary() {
  const files = useAppStore((s) => s.files);
  const result = useAppStore((s) => s.result);
  const detected = SLOT_ORDER.filter((slot) => files[slot]);

  return (
    <div className="rounded-xl border border-line bg-canvas/50 p-3">
      <SectionLabel className="mb-2.5">Pipeline Summary</SectionLabel>

      {detected.length === 0 ? (
        <div className="flex items-center gap-2 py-1 text-2xs text-ink-400">
          <CircleSlash className="h-3.5 w-3.5" />
          Waiting for input sources…
        </div>
      ) : (
        <ul className="space-y-1.5">
          {detected.map((slot) => {
            const def = SLOTS.find((s) => s.key === slot)!;
            return (
              <li key={slot} className="flex items-center gap-2 text-2xs">
                <span className="flex h-5 w-5 items-center justify-center rounded-md bg-surface text-ink-400 border border-line">
                  <Icon name={def.icon} className="h-3 w-3" />
                </span>
                <span className="flex-1 font-500 text-ink-700">{def.label}</span>
                <span className="font-mono text-ink-400">detected</span>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5 text-2xs">
        <span className="text-ink-400">Sources</span>
        <span className="font-600 tnum text-ink-700">{detected.length}/5</span>
      </div>
      {result && (
        <div className="mt-1 flex items-center gap-1.5 text-2xs text-success">
          <FileCheck2 className="h-3.5 w-3.5" />
          Last run produced {result.candidateCount} candidate{result.candidateCount === 1 ? "" : "s"}
        </div>
      )}
    </div>
  );
}
