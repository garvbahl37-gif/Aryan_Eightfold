import { PanelRightClose, PanelRightOpen } from "lucide-react";
import { Header } from "@/components/layout/Header";
import { Sidebar } from "@/components/layout/Sidebar";
import { Workspace } from "@/components/layout/Workspace";
import { PipelineLogs } from "@/components/logs/PipelineLogs";
import { ExplainabilityDrawer } from "@/components/explain/ExplainabilityDrawer";
import { useAppStore } from "@/store/useAppStore";

export default function App() {
  const result = useAppStore((s) => s.result);
  const logsOpen = useAppStore((s) => s.logsOpen);
  const toggleLogs = useAppStore((s) => s.toggleLogs);

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <Header />

      <div className="flex min-h-0 flex-1">
        <Sidebar />

        {/* Main workspace */}
        <main className="relative min-w-0 flex-1 overflow-y-auto scroll-thin bg-canvas">
          <Workspace />
        </main>

        {/* Right logs panel — only meaningful once a run exists, large screens */}
        {result && logsOpen && (
          <aside className="hidden w-[340px] shrink-0 xl:block">
            <PipelineLogs logs={result.logs} />
          </aside>
        )}
      </div>

      {/* Floating logs toggle (large screens, after a run) */}
      {result && (
        <button
          onClick={toggleLogs}
          className="fixed bottom-4 right-4 z-30 hidden h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-2xs font-500 text-ink-600 shadow-pop hover:bg-ink-50 xl:flex"
        >
          {logsOpen ? <PanelRightClose className="h-3.5 w-3.5" /> : <PanelRightOpen className="h-3.5 w-3.5" />}
          {logsOpen ? "Hide logs" : "Show logs"}
        </button>
      )}

      {/* Global explainability drawer */}
      <ExplainabilityDrawer />
    </div>
  );
}
