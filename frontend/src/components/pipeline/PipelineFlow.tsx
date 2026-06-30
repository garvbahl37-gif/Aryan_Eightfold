import { Fragment, useMemo, useState } from "react";
import { Activity, ListTree, Repeat, Workflow } from "lucide-react";
import { cn } from "@/components/common/cn";
import { Card, IconButton, Badge } from "@/components/common/primitives";
import { PipelineNode } from "./PipelineNode";
import { NodeDetails } from "./NodeDetails";
import { TimelineView } from "./TimelineView";
import { usePipelineAnimation } from "@/hooks/usePipelineAnimation";
import { buildStageRuntimes } from "@/lib/pipeline";
import { formatMs } from "@/lib/format";
import { useAppStore } from "@/store/useAppStore";
import type { CandidateDocument } from "@/types/api";
import type { StageStatus } from "@/types/domain";

export function PipelineFlow({ doc, runKey }: { doc: CandidateDocument; runKey: number }) {
  const mode = useAppStore((s) => s.pipelineMode);
  const setMode = useAppStore((s) => s.setPipelineMode);
  const [selected, setSelected] = useState<string | null>(null);

  const fieldCount = useMemo(
    () => Object.keys(doc.candidate).filter((k) => k !== "overall_confidence").length,
    [doc.candidate],
  );
  const stages = useMemo(
    () => buildStageRuntimes(doc.processing_report, doc.validation, fieldCount),
    [doc, fieldCount],
  );
  const phaseSeconds = stages.map((s) => s.seconds);
  const { statuses, replay, running } = usePipelineAnimation(stages.length, runKey, phaseSeconds);

  // Final status overrides: validation node reflects real pass/fail.
  const displayStatus = (i: string, anim: StageStatus): StageStatus => {
    if (anim === "complete" && i === "validation" && !doc.validation.ok) return "failed";
    return anim;
  };

  const selectedStage = stages.find((s) => s.id === selected) ?? null;

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Workflow className="h-4 w-4 text-ink-400" />
          <div>
            <h3 className="text-[13px] font-600 text-ink-800">Transformation Pipeline</h3>
            <p className="text-2xs text-ink-400">
              12 stages · deterministic ETL execution
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={running ? "accent" : "neutral"} mono>
            {running ? <Activity className="h-3 w-3 animate-pulse" /> : null}
            {formatMs(doc.processing_report.total_seconds)}
          </Badge>
          <div className="flex items-center rounded-lg border border-line p-0.5">
            <ModeBtn active={mode === "flow"} onClick={() => setMode("flow")} icon={<Workflow className="h-3.5 w-3.5" />} label="Flow" />
            <ModeBtn active={mode === "timeline"} onClick={() => setMode("timeline")} icon={<ListTree className="h-3.5 w-3.5" />} label="Timeline" />
          </div>
          <IconButton label="Replay animation" onClick={replay}>
            <Repeat className="h-4 w-4" />
          </IconButton>
        </div>
      </div>

      {mode === "flow" ? (
        <>
          <div className="overflow-x-auto scroll-thin px-4 py-5">
            <div className="flex items-center" style={{ minWidth: "max-content" }}>
              {stages.map((stage, i) => {
                const status = displayStatus(stage.id, statuses[i] ?? "pending");
                return (
                  <Fragment key={stage.id}>
                    <PipelineNode
                      stage={stage}
                      status={status}
                      selected={selected === stage.id}
                      onSelect={() => setSelected((cur) => (cur === stage.id ? null : stage.id))}
                    />
                    {i < stages.length - 1 && (
                      <Connector
                        flowing={statuses[i + 1] === "running"}
                        done={statuses[i] === "complete" && statuses[i + 1] === "complete"}
                      />
                    )}
                  </Fragment>
                );
              })}
            </div>
          </div>

          {selectedStage && (
            <div className="border-t border-line bg-ink-50/30 animate-fade-up">
              <NodeDetails stage={selectedStage} />
            </div>
          )}
        </>
      ) : (
        <TimelineView doc={doc} />
      )}
    </Card>
  );
}

function ModeBtn({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center gap-1.5 rounded-md px-2 py-1 text-2xs font-500 transition-colors duration-150",
        active ? "bg-ink-100 text-ink-800" : "text-ink-400 hover:text-ink-700",
      )}
    >
      {icon}
      {label}
    </button>
  );
}

function Connector({ flowing, done }: { flowing: boolean; done: boolean }) {
  return (
    <div className="relative mx-1 h-px w-7 shrink-0">
      <div className={cn("absolute inset-0 h-px", done ? "bg-success/40" : "bg-line")} />
      {flowing && (
        <div
          className="absolute inset-0 h-px animate-flow"
          style={{
            background: "linear-gradient(90deg, transparent, #2563eb, transparent)",
            backgroundSize: "200% 100%",
          }}
        />
      )}
    </div>
  );
}
