import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  Database,
  GitMerge,
  Layers,
  ShieldCheck,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/components/common/cn";
import { formatMs } from "@/lib/format";
import { confidencePct, confidenceTier } from "@/lib/confidence";
import type { CandidateDocument } from "@/types/api";

interface Metric {
  label: string;
  value: string;
  sub?: string;
  icon: LucideIcon;
  tone: "neutral" | "accent" | "success" | "warn" | "danger";
}

const TONE: Record<Metric["tone"], { icon: string; value: string }> = {
  neutral: { icon: "text-ink-400 bg-ink-50", value: "text-ink-900" },
  accent: { icon: "text-accent-600 bg-accent-50", value: "text-ink-900" },
  success: { icon: "text-success bg-success-soft", value: "text-success" },
  warn: { icon: "text-warn bg-warn-soft", value: "text-warn" },
  danger: { icon: "text-danger bg-danger-soft", value: "text-danger" },
};

export function MetricCards({ doc }: { doc: CandidateDocument }) {
  const r = doc.processing_report;
  const s = r.statistics;
  const tier = confidenceTier(s.average_confidence);

  const metrics: Metric[] = [
    { label: "Execution Time", value: formatMs(r.total_seconds), sub: "end-to-end", icon: Clock, tone: "accent" },
    {
      label: "Sources Loaded",
      value: String(r.sources_processed.length),
      sub: r.sources_failed.length ? `${r.sources_failed.length} skipped` : "all parsed",
      icon: Database,
      tone: r.sources_failed.length ? "warn" : "success",
    },
    { label: "Merged Field-Values", value: String(s.merged_field_count), sub: "attributed", icon: Layers, tone: "neutral" },
    {
      label: "Duplicates Removed",
      value: String(s.duplicates_removed),
      sub: "deduplicated",
      icon: Copy,
      tone: s.duplicates_removed ? "accent" : "neutral",
    },
    {
      label: "Conflicts Resolved",
      value: String(r.conflicts.length),
      sub: r.conflicts.length ? "by trust policy" : "none",
      icon: GitMerge,
      tone: r.conflicts.length ? "warn" : "neutral",
    },
    { label: "Fragments Clustered", value: String(s.fragments_clustered), sub: "→ 1 candidate", icon: Layers, tone: "neutral" },
    {
      label: "Validation",
      value: doc.validation.ok ? "Passed" : "Failed",
      sub: doc.validation.ok ? "schema valid" : `${doc.validation.error_count} errors`,
      icon: doc.validation.ok ? ShieldCheck : XCircle,
      tone: doc.validation.ok ? "success" : "danger",
    },
    {
      label: "Overall Confidence",
      value: confidencePct(s.average_confidence),
      sub: `${tier} confidence`,
      icon: tier === "high" ? CheckCircle2 : AlertTriangle,
      tone: tier === "high" ? "success" : tier === "medium" ? "warn" : "danger",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
      {metrics.map((m) => {
        const Icon = m.icon;
        const tone = TONE[m.tone];
        return (
          <div
            key={m.label}
            className="rounded-xl border border-line bg-surface p-3.5 transition-shadow duration-150 hover:shadow-card"
          >
            <div className="mb-2.5 flex items-center justify-between">
              <span className={cn("flex h-7 w-7 items-center justify-center rounded-lg", tone.icon)}>
                <Icon className="h-4 w-4" />
              </span>
            </div>
            <div className={cn("text-[22px] font-700 leading-none tracking-[-0.02em] tnum", tone.value)}>
              {m.value}
            </div>
            <div className="mt-1.5 text-2xs font-500 text-ink-600">{m.label}</div>
            {m.sub && <div className="text-2xs text-ink-400">{m.sub}</div>}
          </div>
        );
      })}
    </div>
  );
}
