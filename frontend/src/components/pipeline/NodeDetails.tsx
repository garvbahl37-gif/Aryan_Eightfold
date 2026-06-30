import { AlertTriangle, ArrowRight, Check } from "lucide-react";
import { cn } from "@/components/common/cn";
import { Badge } from "@/components/common/primitives";
import { formatMs } from "@/lib/format";
import type { StageRuntime } from "@/lib/pipeline";

const TONE_TEXT = {
  neutral: "text-ink-700",
  success: "text-success",
  warn: "text-warn",
  danger: "text-danger",
} as const;

/** Shared detail body for both the hover panel (compact) and inline expansion. */
export function NodeDetails({ stage, compact }: { stage: StageRuntime; compact?: boolean }) {
  return (
    <div className={cn(compact ? "p-3" : "p-4")}>
      <div className="mb-2 flex items-center justify-between gap-3">
        <div className="text-[13px] font-600 text-ink-900">{stage.title}</div>
        <Badge tone="neutral" mono>
          {formatMs(stage.seconds)}
          {stage.phaseShared && stage.phase ? ` · ${stage.phase}` : ""}
        </Badge>
      </div>
      <p className="mb-3 text-2xs leading-relaxed text-ink-500">{stage.blurb}</p>

      <div className="mb-3 space-y-1">
        {stage.operations.map((op) => (
          <div key={op} className="flex items-center gap-1.5 text-2xs text-ink-600">
            <Check className="h-3 w-3 shrink-0 text-success" />
            {op}
          </div>
        ))}
      </div>

      {stage.details.length > 0 && (
        <div className="space-y-1 rounded-lg bg-ink-50/60 p-2.5">
          {stage.details.map((d, i) => (
            <div key={i} className="flex items-baseline justify-between gap-3 text-2xs">
              <span className="text-ink-400">{d.label}</span>
              {d.value && (
                <span className={cn("font-600 tnum", TONE_TEXT[d.tone ?? "neutral"])}>{d.value}</span>
              )}
            </div>
          ))}
        </div>
      )}

      {stage.chain && (
        <div className="mt-3">
          <div className="mb-1.5 text-2xs font-600 uppercase tracking-wider text-ink-400">Trust priority</div>
          <div className="flex flex-wrap items-center gap-1">
            {stage.chain.map((c, i) => (
              <span key={c} className="flex items-center gap-1">
                <span className="rounded-md border border-line bg-surface px-1.5 py-0.5 text-2xs font-500 text-ink-600">
                  {c}
                </span>
                {i < stage.chain!.length - 1 && <ArrowRight className="h-3 w-3 text-ink-300" />}
              </span>
            ))}
          </div>
        </div>
      )}

      {stage.warnings.length > 0 && (
        <div className="mt-3 space-y-1">
          {stage.warnings.map((w, i) => (
            <div key={i} className="flex items-start gap-1.5 rounded-md bg-warn-soft px-2 py-1.5 text-2xs text-warn">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
              <span className="leading-snug">{w}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
