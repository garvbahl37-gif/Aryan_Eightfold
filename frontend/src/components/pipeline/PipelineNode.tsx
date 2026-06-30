import { AlertTriangle, Check, X } from "lucide-react";
import { Icon } from "@/components/common/Icon";
import { cn } from "@/components/common/cn";
import { HoverCard } from "@/components/common/HoverCard";
import { NodeDetails } from "./NodeDetails";
import { formatMs } from "@/lib/format";
import type { StageRuntime } from "@/lib/pipeline";
import type { StageStatus } from "@/types/domain";

const SHELL: Record<StageStatus, string> = {
  pending: "border-line bg-surface",
  running: "border-accent bg-accent-50 shadow-[0_0_0_3px_rgba(37,99,235,0.08)]",
  complete: "border-success/30 bg-surface",
  failed: "border-danger/40 bg-danger-50/50",
};
const ICON_WRAP: Record<StageStatus, string> = {
  pending: "bg-ink-50 text-ink-300",
  running: "bg-accent text-white",
  complete: "bg-success-soft text-success",
  failed: "bg-danger-soft text-danger",
};

export function PipelineNode({
  stage,
  status,
  selected,
  onSelect,
}: {
  stage: StageRuntime;
  status: StageStatus;
  selected: boolean;
  onSelect: () => void;
}) {
  const hasWarn = stage.warnings.length > 0;

  return (
    <HoverCard width={300} trigger={
      <button
        onClick={onSelect}
        aria-pressed={selected}
        className={cn(
          "relative flex w-[156px] shrink-0 flex-col gap-2 rounded-xl border p-3 text-left transition-all duration-150",
          SHELL[status],
          selected ? "ring-2 ring-accent ring-offset-1 ring-offset-canvas" : "hover:border-ink-200",
        )}
      >
        <div className="flex items-center justify-between">
          <span
            className={cn(
              "flex h-7 w-7 items-center justify-center rounded-lg transition-colors duration-150",
              ICON_WRAP[status],
              status === "running" && "animate-pulse-soft",
            )}
          >
            <Icon name={stage.icon} className="h-4 w-4" />
          </span>
          <StatusGlyph status={status} hasWarn={hasWarn} />
        </div>

        <div className="min-w-0">
          <div className="truncate text-[12px] font-600 leading-tight text-ink-800">{stage.title}</div>
          <div className="mt-0.5 truncate text-2xs text-ink-400">{stage.operations[0]}</div>
        </div>

        <div className="flex items-center justify-between">
          <span
            className={cn(
              "font-mono text-2xs tnum",
              status === "complete" || status === "failed" ? "text-ink-500" : "text-ink-300",
            )}
          >
            {status === "pending" ? "queued" : formatMs(stage.seconds)}
          </span>
          {hasWarn && (status === "complete" || status === "failed") && (
            <span className="flex items-center gap-0.5 text-2xs text-warn">
              <AlertTriangle className="h-3 w-3" />
              {stage.warnings.length}
            </span>
          )}
        </div>
      </button>
    }>
      <NodeDetails stage={stage} compact />
    </HoverCard>
  );
}

function StatusGlyph({ status, hasWarn }: { status: StageStatus; hasWarn: boolean }) {
  if (status === "complete")
    return (
      <span className={cn("flex h-4 w-4 items-center justify-center rounded-full", hasWarn ? "bg-warn" : "bg-success")}>
        <Check className="h-2.5 w-2.5 text-white" />
      </span>
    );
  if (status === "failed")
    return (
      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-danger">
        <X className="h-2.5 w-2.5 text-white" />
      </span>
    );
  if (status === "running")
    return <span className="h-2 w-2 animate-pulse rounded-full bg-accent" />;
  return <span className="h-2 w-2 rounded-full bg-ink-200" />;
}
