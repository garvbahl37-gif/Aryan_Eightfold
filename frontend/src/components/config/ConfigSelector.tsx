import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { useHealth } from "@/hooks/useHealth";
import { useAppStore } from "@/store/useAppStore";
import { titleCase } from "@/lib/format";

// The explainability config is an internal projection that powers the canonical
// + explainability views; it is not offered as a user-facing output choice.
const HIDDEN = new Set(["explainability"]);

const FALLBACK = ["default", "recruiter_view", "interview_view"];

export function ConfigSelector() {
  const { data } = useHealth();
  const config = useAppStore((s) => s.config);
  const setConfig = useAppStore((s) => s.setConfig);

  const options = (data?.configs ?? FALLBACK).filter((c) => !HIDDEN.has(c));

  return (
    <div>
      <label className="mb-1.5 flex items-center gap-1.5 text-2xs font-600 uppercase tracking-wider text-ink-400">
        <SlidersHorizontal className="h-3 w-3" />
        Projection Config
      </label>
      <div className="relative">
        <select
          value={config}
          onChange={(e) => setConfig(e.target.value)}
          className="h-9 w-full appearance-none rounded-lg border border-line bg-surface pl-3 pr-9 text-[13px] font-500 text-ink-800 transition-colors hover:border-ink-200 focus:border-accent"
        >
          {options.map((c) => (
            <option key={c} value={c}>
              {titleCase(c)}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
      </div>
      <p className="mt-1.5 text-2xs leading-relaxed text-ink-400">
        Shapes the projected output. The full canonical record is always computed for explainability.
      </p>
    </div>
  );
}
