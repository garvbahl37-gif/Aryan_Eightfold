import { ArrowLeft, Boxes, MousePointerClick, ShieldCheck, Workflow } from "lucide-react";
import { PipelineFlow } from "@/components/pipeline/PipelineFlow";
import { MetricCards } from "@/components/metrics/MetricCards";
import { ProcessingReport } from "@/components/metrics/ProcessingReport";
import { CandidatePanel } from "@/components/candidate/CandidatePanel";
import { BottomToolbar } from "./BottomToolbar";
import { useAppStore } from "@/store/useAppStore";

export function Workspace() {
  const result = useAppStore((s) => s.result);

  if (!result) return <EmptyWorkspace />;

  return (
    <div className="flex flex-col gap-4 px-5 py-5">
      <PipelineFlow doc={result.explainDoc} runKey={result.completedAt} />
      <MetricCards doc={result.selectedDoc} />
      <div className="grid grid-cols-1 gap-4 2xl:grid-cols-[1.15fr_1fr]">
        <CandidatePanel result={result} />
        <ProcessingReport doc={result.explainDoc} />
      </div>
      <BottomToolbar result={result} />
    </div>
  );
}

function EmptyWorkspace() {
  const steps = [
    { icon: Boxes, label: "Upload sources", desc: "Resume, CSV, ATS, GitHub, Notes" },
    { icon: Workflow, label: "Run the pipeline", desc: "12-stage deterministic ETL" },
    { icon: MousePointerClick, label: "Inspect any field", desc: "Confidence + provenance" },
    { icon: ShieldCheck, label: "Validate & export", desc: "Schema-checked output" },
  ];
  return (
    <div className="flex h-full flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-surface shadow-card">
        <Workflow className="h-6 w-6 text-accent-500" />
      </div>
      <h2 className="text-[18px] font-700 tracking-[-0.01em] text-ink-900">Engineering console ready</h2>
      <p className="mt-1.5 max-w-md text-[13px] leading-relaxed text-ink-500">
        Upload candidate sources on the left and run the transformer. The pipeline merges every source into one
        canonical, fully-attributed profile — deterministically.
      </p>
      <div className="mt-2 flex items-center gap-1.5 text-2xs text-ink-400">
        <ArrowLeft className="h-3.5 w-3.5" />
        Start by adding a source file
      </div>

      <div className="mt-8 grid w-full max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
        {steps.map((s, i) => {
          const Icon = s.icon;
          return (
            <div key={i} className="rounded-xl border border-line bg-surface p-3.5 text-left">
              <div className="mb-2 flex h-7 w-7 items-center justify-center rounded-lg bg-ink-50 text-ink-400">
                <Icon className="h-4 w-4" />
              </div>
              <div className="text-2xs font-600 text-ink-700">
                {i + 1}. {s.label}
              </div>
              <div className="mt-0.5 text-2xs text-ink-400">{s.desc}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
