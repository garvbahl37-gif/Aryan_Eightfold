import { cn } from "@/components/common/cn";
import { SOURCE_SHORT } from "@/lib/sources";
import type { SourceKey } from "@/types/domain";

const TONE: Record<SourceKey, string> = {
  resume: "bg-accent-50 text-accent-600 border-accent-100",
  recruiter_csv: "bg-ink-50 text-ink-600 border-ink-100",
  ats_json: "bg-ink-50 text-ink-600 border-ink-100",
  github: "bg-ink-50 text-ink-600 border-ink-100",
  recruiter_notes: "bg-ink-50 text-ink-500 border-ink-100",
  unknown: "bg-ink-50 text-ink-400 border-ink-100",
};

export function SourceChips({ sources, max = 5 }: { sources: SourceKey[]; max?: number }) {
  const shown = sources.slice(0, max);
  return (
    <div className="flex items-center gap-1">
      {shown.map((s) => (
        <span
          key={s}
          className={cn("rounded border px-1 py-px text-[10px] font-600 leading-none", TONE[s])}
          title={s}
        >
          {SOURCE_SHORT[s]}
        </span>
      ))}
      {sources.length === 0 && <span className="text-2xs text-ink-300">—</span>}
    </div>
  );
}
