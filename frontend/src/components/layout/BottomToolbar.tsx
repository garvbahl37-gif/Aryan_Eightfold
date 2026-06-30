import { Copy, Download, FileJson, RotateCcw } from "lucide-react";
import { Button } from "@/components/common/primitives";
import { useAppStore, type RunResult } from "@/store/useAppStore";

function downloadJson(data: unknown, name: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function BottomToolbar({ result }: { result: RunResult }) {
  const reset = useAppStore((s) => s.reset);

  const copyJson = () => navigator.clipboard.writeText(JSON.stringify(result.selectedDoc.candidate, null, 2));

  return (
    <div className="sticky bottom-0 z-10 flex items-center justify-between gap-3 rounded-xl border border-line bg-surface/90 px-4 py-2.5 shadow-card backdrop-blur">
      <div className="flex items-center gap-1.5 text-2xs text-ink-400">
        <FileJson className="h-3.5 w-3.5" />
        Candidate <span className="font-mono text-ink-600">{result.selectedDoc.processing_report.candidate_id}</span> ready
      </div>
      <div className="flex items-center gap-2">
        <Button size="sm" variant="ghost" icon={<Copy className="h-3.5 w-3.5" />} onClick={copyJson}>
          Copy JSON
        </Button>
        <Button
          size="sm"
          variant="secondary"
          icon={<Download className="h-3.5 w-3.5" />}
          onClick={() => downloadJson(result.selectedDoc.candidate, `candidate-${result.configName}.json`)}
        >
          Download JSON
        </Button>
        <Button
          size="sm"
          variant="secondary"
          icon={<Download className="h-3.5 w-3.5" />}
          onClick={() => downloadJson(result.selectedDoc.processing_report, "processing-report.json")}
        >
          Download Report
        </Button>
        <Button size="sm" variant="ghost" icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={reset}>
          Reset
        </Button>
      </div>
    </div>
  );
}
