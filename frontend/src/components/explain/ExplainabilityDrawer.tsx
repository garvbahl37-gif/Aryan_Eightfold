import { useMemo } from "react";
import {
  ArrowRight,
  Check,
  CircleDot,
  Code2,
  GitMerge,
  Info,
  ScrollText,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import { Drawer, DrawerSection } from "@/components/common/Drawer";
import { Badge } from "@/components/common/primitives";
import { ConfidenceMeter } from "@/components/common/confidence";
import { CopyButton } from "@/components/common/CopyButton";
import { cn } from "@/components/common/cn";
import { usePolicies } from "@/hooks/usePolicies";
import { useAppStore } from "@/store/useAppStore";
import { buildExplain } from "@/lib/explain";
import { confidencePct } from "@/lib/confidence";
import { asString } from "@/lib/format";
import { SOURCE_DISPLAY, SOURCE_ORDER } from "@/lib/sources";
import type { ResolvedField } from "@/types/domain";

export function ExplainabilityDrawer() {
  const field = useAppStore((s) => s.drawerField);
  const close = useAppStore((s) => s.closeDrawer);
  const result = useAppStore((s) => s.result);
  const { data: policies } = usePolicies();

  const report = result?.explainDoc.processing_report;
  const model = useMemo(
    () => (field && report ? buildExplain(field, report, policies) : null),
    [field, report, policies],
  );

  if (!field || !model) return null;

  return (
    <Drawer
      open={!!field}
      onClose={close}
      subtitle="Field Explainability"
      title={field.label}
      width={460}
      footer={<CopyButton text={JSON.stringify(model.rawProvenance, null, 2)} label="Copy provenance" />}
    >
      {/* Value + confidence */}
      <div className="mb-1 rounded-xl border border-line bg-canvas/50 p-3.5">
        <div className="mb-1 text-2xs text-ink-400">Current value</div>
        <div className="mb-3 break-words font-mono text-[14px] font-600 text-ink-900">
          {fieldValue(field)}
        </div>
        <ConfidenceMeter score={field.confidence} size="lg" />
      </div>

      {/* Why selected */}
      <DrawerSection title="Why was this selected?">
        <ul className="space-y-1.5">
          {model.whyReasons.map((r, i) => (
            <li key={i} className="flex items-start gap-2 text-2xs text-ink-700">
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
              <span className="leading-snug">{r}</span>
            </li>
          ))}
        </ul>
      </DrawerSection>

      {/* Confidence breakdown */}
      <DrawerSection
        title="Confidence Breakdown"
        right={
          model.breakdown.exact ? (
            <Badge tone="success">deterministic</Badge>
          ) : (
            <Badge tone="warn">≈ reported {confidencePct(model.breakdown.reported)}</Badge>
          )
        }
      >
        <div className="space-y-2">
          <BreakdownRow label={`Base score · ${SOURCE_DISPLAY[model.breakdown.baseSource]}`} value={model.breakdown.base} tone="accent" />
          <BreakdownRow
            label={`Agreement bonus${model.breakdown.agreeingSources > 1 ? ` · ${model.breakdown.agreeingSources} sources` : ""}`}
            value={model.breakdown.agreementBonus}
            tone="success"
            sign="+"
          />
          <BreakdownRow label="Conflict penalty" value={model.breakdown.conflictPenalty} tone="danger" sign="−" />
          <BreakdownRow label="Inference penalty" value={model.breakdown.inferencePenalty} tone="warn" sign="−" />
          <div className="mt-2 flex items-center justify-between border-t border-line pt-2">
            <span className="text-2xs font-600 text-ink-700">Final score</span>
            <span className="font-mono text-sm font-700 text-success tnum">
              {model.breakdown.reconstructed.toFixed(2)}
            </span>
          </div>
        </div>
      </DrawerSection>

      {/* Source provenance */}
      <DrawerSection title="Source Provenance">
        <div className="space-y-1">
          {SOURCE_ORDER.map((src) => {
            const c = model.contributions.find((x) => x.source === src);
            const present = c?.present ?? false;
            return (
              <div key={src} className="flex items-center justify-between rounded-lg px-2 py-1.5 odd:bg-ink-50/50">
                <div className="flex items-center gap-2">
                  {present ? (
                    <Check className="h-3.5 w-3.5 text-success" />
                  ) : (
                    <X className="h-3.5 w-3.5 text-ink-300" />
                  )}
                  <span className={cn("text-2xs font-500", present ? "text-ink-700" : "text-ink-400")}>
                    {SOURCE_DISPLAY[src]}
                  </span>
                </div>
                <span className={cn("text-2xs", present ? "text-ink-500" : "text-ink-300")}>
                  {present ? c?.label : "Not present"}
                </span>
              </div>
            );
          })}
        </div>
      </DrawerSection>

      {/* Transformation history */}
      <DrawerSection title="Transformation History">
        <ol className="relative ml-1">
          {model.transformSteps.map((step, i) => {
            const last = i === model.transformSteps.length - 1;
            return (
              <li key={i} className="relative flex gap-3 pb-3 last:pb-0">
                <div className="relative flex flex-col items-center">
                  {step.status === "done" ? (
                    <CircleDot className={cn("z-10 h-3.5 w-3.5", last ? "text-success" : "text-accent-500")} />
                  ) : (
                    <Info className="z-10 h-3.5 w-3.5 text-warn" />
                  )}
                  {!last && <span className="absolute top-3.5 h-full w-px bg-line" />}
                </div>
                <div className="min-w-0 pb-0.5">
                  <div className="text-2xs font-500 text-ink-700">{step.label}</div>
                  {step.detail && <div className="font-mono text-2xs text-ink-400">{step.detail}</div>}
                </div>
              </li>
            );
          })}
        </ol>
      </DrawerSection>

      {/* Conflict resolution */}
      {model.hadConflict && model.conflict && (
        <DrawerSection title="Conflict Resolution">
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 rounded-lg border border-success/25 bg-success-soft px-2.5 py-1.5">
              <Trophy className="h-3.5 w-3.5 text-success" />
              <span className="text-2xs font-600 text-success">{asString(model.conflict.chosen_value)}</span>
              <span className="ml-auto text-2xs text-success/70">{model.conflict.chosen_source} · won</span>
            </div>
            {model.conflict.rejected.map((r, i) => (
              <div key={i} className="flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5">
                <X className="h-3.5 w-3.5 text-ink-300" />
                <span className="text-2xs text-ink-500 line-through">{asString(r.value)}</span>
                <span className="ml-auto text-2xs text-ink-400">{r.source} · rejected</span>
              </div>
            ))}
            <p className="flex items-start gap-1.5 pt-1 text-2xs text-ink-500">
              <ArrowRight className="mt-0.5 h-3 w-3 shrink-0 text-ink-300" />
              <span className="font-mono">{model.conflict.explanation}</span>
            </p>
          </div>
        </DrawerSection>
      )}

      {/* Normalization details */}
      <DrawerSection
        title="Normalization Modules"
        right={<Badge tone="neutral" mono>{model.normalizePhaseMs != null ? `${(model.normalizePhaseMs * 1000).toFixed(0)} ms` : "—"}</Badge>}
      >
        <div className="space-y-1">
          {model.modules.map((m) => (
            <div key={m.name} className="flex items-center justify-between rounded-lg px-2 py-1.5 odd:bg-ink-50/50">
              <div className="flex items-center gap-2">
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-success-soft">
                  <Check className="h-2.5 w-2.5 text-success" />
                </span>
                <span className="text-2xs font-500 text-ink-700">{m.name}</span>
              </div>
              <span className="font-mono text-2xs text-ink-400">{m.result}</span>
            </div>
          ))}
        </div>
      </DrawerSection>

      {/* Merge policy */}
      {model.mergePolicy && (
        <DrawerSection title="Merge Policy">
          <div className="flex items-start gap-2 rounded-lg bg-accent-50 px-3 py-2.5">
            <GitMerge className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-600" />
            <span className="text-2xs leading-relaxed text-ink-700">{model.mergePolicy}</span>
          </div>
        </DrawerSection>
      )}

      {/* Decision summary */}
      <DrawerSection title="Decision Summary">
        <div className="flex items-start gap-2 rounded-xl border border-line bg-canvas/50 px-3 py-3">
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-500" />
          <p className="text-2xs leading-relaxed text-ink-600">{model.decisionSummary}</p>
        </div>
        <p className="mt-1.5 flex items-center gap-1 px-1 text-[10px] text-ink-300">
          <ScrollText className="h-3 w-3" /> Deterministic — generated from backend metadata, not AI.
        </p>
      </DrawerSection>

      {/* Developer view */}
      <DrawerSection title="Developer View">
        <div className="overflow-hidden rounded-lg border border-line bg-ink-900">
          <div className="flex items-center gap-1.5 border-b border-white/10 px-2.5 py-1.5">
            <Code2 className="h-3 w-3 text-white/40" />
            <span className="font-mono text-[10px] text-white/40">provenance[]</span>
          </div>
          <pre className="max-h-48 overflow-auto scroll-thin p-2.5 font-mono text-[11px] leading-relaxed text-white/80">
            {JSON.stringify(model.rawProvenance, null, 2)}
          </pre>
        </div>
      </DrawerSection>
    </Drawer>
  );
}

function fieldValue(field: ResolvedField): string {
  if (Array.isArray(field.value)) return (field.value as unknown[]).map(String).join(", ");
  return String(field.value);
}

function BreakdownRow({
  label,
  value,
  tone,
  sign,
}: {
  label: string;
  value: number;
  tone: "accent" | "success" | "danger" | "warn";
  sign?: "+" | "−";
}) {
  const dim = value === 0;
  const barColor = { accent: "bg-accent", success: "bg-success", danger: "bg-danger", warn: "bg-warn" }[tone];
  const textColor = { accent: "text-ink-700", success: "text-success", danger: "text-danger", warn: "text-warn" }[tone];
  return (
    <div className={cn("flex items-center gap-2.5", dim && "opacity-40")}>
      <span className="w-[150px] shrink-0 text-2xs text-ink-500">{label}</span>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-100">
        <div className={cn("h-full rounded-full", barColor)} style={{ width: `${Math.min(100, value * 100)}%` }} />
      </div>
      <span className={cn("w-9 shrink-0 text-right font-mono text-2xs font-600 tnum", textColor)}>
        {dim ? "0.00" : `${sign ?? ""}${value.toFixed(2)}`}
      </span>
    </div>
  );
}
