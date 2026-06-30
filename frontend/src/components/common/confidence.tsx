/** Confidence visualizations: a compact badge and a large meter. */
import { cn } from "./cn";
import { confidencePct, confidenceTier } from "@/lib/confidence";
import type { ConfidenceTier } from "@/types/domain";

const TIER_TEXT: Record<ConfidenceTier, string> = {
  high: "text-success",
  medium: "text-warn",
  low: "text-danger",
};
const TIER_BG: Record<ConfidenceTier, string> = {
  high: "bg-success",
  medium: "bg-warn",
  low: "bg-danger",
};
const TIER_SOFT: Record<ConfidenceTier, string> = {
  high: "bg-success-soft border-success/20 text-success",
  medium: "bg-warn-soft border-warn/20 text-warn",
  low: "bg-danger-soft border-danger/20 text-danger",
};

export function ConfidenceBadge({
  score,
  className,
}: {
  score: number | null;
  className?: string;
}) {
  if (score == null) return null;
  const tier = confidenceTier(score);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-2xs font-600 tnum leading-none",
        TIER_SOFT[tier],
        className,
      )}
      title={`Confidence ${confidencePct(score)}`}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", TIER_BG[tier])} />
      {confidencePct(score)}
    </span>
  );
}

export function ConfidenceMeter({
  score,
  size = "md",
  showLabel = true,
}: {
  score: number | null;
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
}) {
  const tier = confidenceTier(score);
  const pct = score == null ? 0 : Math.round(score * 100);
  const h = size === "lg" ? "h-2.5" : size === "sm" ? "h-1.5" : "h-2";
  return (
    <div className="w-full">
      {showLabel && (
        <div className="mb-1.5 flex items-baseline justify-between">
          <span className="text-2xs text-ink-400">Overall confidence</span>
          <span className={cn("text-sm font-700 tnum", TIER_TEXT[tier])}>{confidencePct(score)}</span>
        </div>
      )}
      <div
        className={cn("w-full overflow-hidden rounded-full bg-ink-100", h)}
        role="meter"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={cn("h-full rounded-full transition-all duration-500 ease-out", TIER_BG[tier])}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
