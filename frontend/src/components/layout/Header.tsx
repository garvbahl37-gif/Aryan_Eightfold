import { Boxes, Settings } from "lucide-react";
import { useHealth } from "@/hooks/useHealth";
import { IconButton, StatusDot } from "@/components/common/primitives";

export function Header() {
  const { data, isError, isLoading } = useHealth();
  const online = !isError && !!data;

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-line bg-surface px-5">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink-900 text-white">
          <Boxes className="h-[18px] w-[18px]" />
        </div>
        <div className="leading-tight">
          <div className="flex items-center gap-2">
            <h1 className="text-[15px] font-700 tracking-[-0.01em] text-ink-900">Candidate Transformer</h1>
          </div>
          <p className="text-2xs text-ink-400">Deterministic Multi-Source Candidate Engine</p>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 rounded-lg border border-line bg-canvas px-2.5 py-1.5">
          <StatusDot tone={online ? "success" : isLoading ? "warn" : "danger"} pulse={online} />
          <span className="text-2xs font-500 text-ink-600">
            {online ? "Backend online" : isLoading ? "Connecting…" : "Backend offline"}
          </span>
          {data?.version && (
            <span className="ml-1 rounded bg-ink-100 px-1.5 py-0.5 font-mono text-2xs text-ink-500">
              v{data.version}
            </span>
          )}
        </div>
        <IconButton label="Settings">
          <Settings className="h-4 w-4" />
        </IconButton>
      </div>
    </header>
  );
}
