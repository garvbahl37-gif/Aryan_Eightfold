import { useEffect, useRef } from "react";
import { Terminal } from "lucide-react";
import { cn } from "@/components/common/cn";

interface ParsedLine {
  stage: string;
  message: string;
  tone: "neutral" | "accent" | "success" | "warn" | "danger";
}

function parse(line: string): ParsedLine {
  const m = /^\[([^\]]+)\]\s*(.*)$/.exec(line);
  const stage = m?.[1] ?? "log";
  const message = m?.[2] ?? line;
  const t = message.toLowerCase();
  let tone: ParsedLine["tone"] = "neutral";
  if (/conflict|warning|skipping|produced no data/.test(t)) tone = "warn";
  else if (/fail|error|invalid/.test(t)) tone = "danger";
  else if (/valid|success|complete|loaded|parsed|merged|normalized/.test(t)) tone = "success";
  else if (/projection|applied|config/.test(t)) tone = "accent";
  return { stage, message, tone };
}

const STAGE_COLOR: Record<ParsedLine["tone"], string> = {
  neutral: "text-white/50",
  accent: "text-accent-400",
  success: "text-success",
  warn: "text-warn",
  danger: "text-danger",
};

export function PipelineLogs({ logs }: { logs: string[] }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [logs]);

  return (
    <div className="flex h-full flex-col bg-ink-900">
      <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
        <Terminal className="h-3.5 w-3.5 text-white/50" />
        <span className="text-2xs font-600 uppercase tracking-wider text-white/60">Pipeline Logs</span>
        <span className="ml-auto rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-white/40">
          {logs.length} lines
        </span>
      </div>
      <div ref={ref} className="flex-1 overflow-y-auto scroll-thin p-3 font-mono text-[11px] leading-relaxed">
        {logs.length === 0 ? (
          <div className="text-white/30">No logs — run a transformation.</div>
        ) : (
          logs.map((line, i) => {
            const p = parse(line);
            return (
              <div key={i} className="flex gap-2 py-0.5 animate-fade-in">
                <span className="select-none text-white/20 tnum">{String(i + 1).padStart(2, "0")}</span>
                <span className={cn("shrink-0", STAGE_COLOR[p.tone])}>[{p.stage}]</span>
                <span className="text-white/75">{p.message}</span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
