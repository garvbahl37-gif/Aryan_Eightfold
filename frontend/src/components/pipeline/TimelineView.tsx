import { useMemo } from "react";
import { cn } from "@/components/common/cn";
import { buildTimeline } from "@/lib/pipeline";
import { useAppStore } from "@/store/useAppStore";
import type { CandidateDocument } from "@/types/api";

/** Production-log-style timeline of the run, reconstructed from phase durations. */
export function TimelineView({ doc }: { doc: CandidateDocument }) {
  const completedAt = useAppStore((s) => s.completedAt) ?? Date.now();
  const events = useMemo(
    () => buildTimeline(doc.processing_report, completedAt),
    [doc, completedAt],
  );

  return (
    <div className="px-4 py-4">
      <div className="overflow-hidden rounded-xl border border-line bg-ink-900">
        <div className="flex items-center gap-1.5 border-b border-white/10 px-3 py-2">
          <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
          <span className="ml-2 font-mono text-2xs text-white/40">pipeline.log</span>
        </div>
        <div className="max-h-[280px] overflow-y-auto scroll-thin p-3 font-mono text-2xs leading-relaxed">
          {events.map((e, i) => {
            const done = e.phase === "done";
            return (
              <div key={i} className="flex items-start gap-3 py-0.5">
                <span className="shrink-0 text-white/35 tnum">{e.clock}</span>
                <span className={cn("shrink-0 tnum", done ? "text-success" : "text-accent-400")}>
                  +{e.offsetMs.toFixed(0)}ms
                </span>
                <span className={cn(done ? "text-success" : "text-white/80")}>
                  {done ? "✓ " : "› "}
                  {e.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
