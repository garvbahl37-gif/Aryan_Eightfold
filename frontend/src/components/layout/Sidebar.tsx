import { useState } from "react";
import { Database } from "lucide-react";
import { SectionLabel } from "@/components/common/primitives";
import { ErrorBanner } from "@/components/common/feedback";
import { UploadCard } from "@/components/upload/UploadCard";
import { ConfigSelector } from "@/components/config/ConfigSelector";
import { TransformButton } from "@/components/config/TransformButton";
import { PipelineSummary } from "@/components/config/PipelineSummary";
import { SLOTS } from "@/lib/slots";

export function Sidebar() {
  const [error, setError] = useState<{ msg: string; offline: boolean } | null>(null);

  return (
    <aside className="flex w-[320px] shrink-0 flex-col border-r border-line bg-surface">
      <div className="flex-1 overflow-y-auto scroll-thin px-4 py-4">
        <div className="mb-3 flex items-center gap-1.5">
          <Database className="h-3.5 w-3.5 text-ink-400" />
          <SectionLabel>Input Sources</SectionLabel>
        </div>
        <div className="space-y-2">
          {SLOTS.map((slot) => (
            <UploadCard key={slot.key} slot={slot} />
          ))}
        </div>

        <div className="my-5 h-px bg-line" />

        <ConfigSelector />

        <div className="my-5 h-px bg-line" />

        <PipelineSummary />
      </div>

      <div className="shrink-0 space-y-2.5 border-t border-line px-4 py-4">
        {error && (
          <ErrorBanner
            title={error.offline ? "Backend offline" : "Transformation failed"}
            message={error.msg}
            offline={error.offline}
          />
        )}
        <TransformButton onError={(msg, offline) => setError(offline || msg ? { msg, offline } : null)} />
        <p className="text-center text-2xs text-ink-300">
          Pipeline runs deterministically · no data leaves the backend
        </p>
      </div>
    </aside>
  );
}
