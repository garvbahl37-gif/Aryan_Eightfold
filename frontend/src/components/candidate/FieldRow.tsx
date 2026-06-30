import { ChevronRight } from "lucide-react";
import { cn } from "@/components/common/cn";
import { ConfidenceBadge } from "@/components/common/confidence";
import { SourceChips } from "./SourceChips";
import { useAppStore } from "@/store/useAppStore";
import type { ResolvedField } from "@/types/domain";

function renderValue(field: ResolvedField): string {
  if (Array.isArray(field.value)) return (field.value as unknown[]).map(String).join(", ");
  return String(field.value);
}

/**
 * A single canonical field. Clicking it opens the Field Explainability drawer —
 * every value in the record is auditable.
 */
export function FieldRow({
  field,
  label,
  mono,
}: {
  field: ResolvedField | null;
  label: string;
  mono?: boolean;
}) {
  const openField = useAppStore((s) => s.openField);

  if (!field) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg px-3 py-2.5">
        <div>
          <div className="text-2xs text-ink-400">{label}</div>
          <div className="text-[13px] text-ink-300">Not available</div>
        </div>
        <span className="text-2xs text-ink-300">no sources</span>
      </div>
    );
  }

  return (
    <button
      onClick={() => openField(field)}
      className="group flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors duration-150 hover:bg-ink-50 focus-visible:bg-ink-50"
      title="Click to explain this field"
    >
      <div className="min-w-0">
        <div className="text-2xs text-ink-400">{label}</div>
        <div className={cn("truncate text-[13px] font-500 text-ink-800", mono && "font-mono")}>
          {renderValue(field)}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <SourceChips sources={field.sources} />
        <ConfidenceBadge score={field.confidence} />
        <ChevronRight className="h-4 w-4 text-ink-300 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink-500" />
      </div>
    </button>
  );
}
