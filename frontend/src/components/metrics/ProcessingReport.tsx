import { AlertTriangle, ArrowRight, CheckCircle2, GitMerge, ScrollText, Trophy } from "lucide-react";
import { Card, CardHeader, Badge } from "@/components/common/primitives";
import { cn } from "@/components/common/cn";
import { asString } from "@/lib/format";
import { sourceDisplay } from "@/lib/sources";
import type { CandidateDocument } from "@/types/api";

interface ParsedWarning {
  module: string;
  message: string;
  recovery: string;
  tone: "warn" | "neutral";
}

function parseWarning(w: string): ParsedWarning {
  const m = /^\[([^\]]+)\]\s*(.*)$/.exec(w);
  const module = m?.[1] ?? "Pipeline";
  const message = m?.[2] ?? w;
  const t = message.toLowerCase();
  let recovery = "Handled";
  if (/skipping|skipped|produced no data/.test(t)) recovery = "Skipped";
  else if (/removed|duplicate/.test(t)) recovery = "Removed";
  else if (/conflict|kept|rejected/.test(t)) recovery = "Resolved";
  else if (/recover|alias|unknown/.test(t)) recovery = "Recovered";
  return { module, message, recovery, tone: "warn" };
}

export function ProcessingReport({ doc }: { doc: CandidateDocument }) {
  const r = doc.processing_report;
  const warnings = r.warnings.map(parseWarning);

  return (
    <Card>
      <CardHeader
        title="Processing Report"
        subtitle="Engineering diagnostics for this run"
        icon={<ScrollText className="h-4 w-4" />}
        actions={
          <Badge tone={warnings.length ? "warn" : "success"}>
            {warnings.length ? `${warnings.length} warnings` : "clean run"}
          </Badge>
        }
      />

      {/* Conflict resolution */}
      <div className="border-t border-line px-4 py-3">
        <div className="mb-2.5 flex items-center gap-1.5 text-2xs font-600 uppercase tracking-wider text-ink-400">
          <GitMerge className="h-3.5 w-3.5" />
          Conflict Resolution
          <span className="ml-1 rounded bg-ink-100 px-1.5 py-0.5 tnum text-ink-500">{r.conflicts.length}</span>
        </div>
        {r.conflicts.length === 0 ? (
          <div className="flex items-center gap-2 py-1 text-2xs text-ink-400">
            <CheckCircle2 className="h-3.5 w-3.5 text-success" />
            No conflicting values across sources.
          </div>
        ) : (
          <div className="space-y-2.5">
            {r.conflicts.map((c, i) => (
              <div key={i} className="rounded-lg border border-line bg-canvas/40 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-mono text-2xs font-600 text-ink-700">{c.field}</span>
                  <Badge tone="neutral">{c.policy.replace(/_/g, " ")}</Badge>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-md border border-success/25 bg-success-soft px-2 py-1 text-2xs font-500 text-success">
                    <Trophy className="h-3 w-3" />
                    {asString(c.chosen_value)}
                    <span className="text-success/70">· {c.chosen_source}</span>
                  </span>
                  {c.rejected.map((rej, j) => (
                    <span key={j} className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-1 text-2xs text-ink-400 line-through">
                      {asString(rej.value)}
                      <span className="no-underline">· {sourceDisplay(rej.source)}</span>
                    </span>
                  ))}
                </div>
                <div className="mt-2 flex items-start gap-1.5 text-2xs text-ink-500">
                  <ArrowRight className="mt-0.5 h-3 w-3 shrink-0 text-ink-300" />
                  <span className="font-mono">{c.explanation}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Warnings */}
      {warnings.length > 0 && (
        <div className="border-t border-line px-4 py-3">
          <div className="mb-2.5 flex items-center gap-1.5 text-2xs font-600 uppercase tracking-wider text-ink-400">
            <AlertTriangle className="h-3.5 w-3.5" />
            Warnings & Recovery
          </div>
          <div className="space-y-1.5">
            {warnings.map((w, i) => (
              <div key={i} className="flex items-center gap-2.5 rounded-lg bg-warn-soft/50 px-2.5 py-2">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-warn" />
                <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-2xs text-ink-500 shrink-0">
                  {w.module}
                </span>
                <span className="min-w-0 flex-1 truncate text-2xs text-ink-700">{w.message}</span>
                <Badge tone="success" className={cn(w.recovery === "Skipped" && "!bg-ink-50 !text-ink-500 !border-ink-100")}>
                  {w.recovery}
                </Badge>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
