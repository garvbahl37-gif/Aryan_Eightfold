import { useMemo, useState } from "react";
import { BadgeCheck, ShieldAlert, ShieldCheck } from "lucide-react";
import { Card } from "@/components/common/primitives";
import { Badge } from "@/components/common/primitives";
import { Tabs, type TabItem } from "@/components/common/Tabs";
import { ConfidenceBadge } from "@/components/common/confidence";
import { CandidateOverview } from "./CandidateOverview";
import { SkillsCard } from "./SkillsCard";
import { ExperienceTimeline, EducationTimeline } from "./Timelines";
import { JsonViewer } from "@/components/json/JsonViewer";
import { buildCanonical } from "@/lib/transformModel";
import { titleCase } from "@/lib/format";
import { useAppStore, type CandidateTab } from "@/store/useAppStore";
import type { RunResult } from "@/store/useAppStore";

export function CandidatePanel({ result }: { result: RunResult }) {
  const tab = useAppStore((s) => s.candidateTab);
  const setTab = useAppStore((s) => s.setCandidateTab);
  const [jsonMode, setJsonMode] = useState<"output" | "canonical">("output");

  const candidate = useMemo(() => buildCanonical(result.explainDoc), [result.explainDoc]);
  const validation = result.selectedDoc.validation;

  const items: TabItem<CandidateTab>[] = [
    { id: "overview", label: "Overview" },
    { id: "experience", label: "Experience", count: candidate.experience.length },
    { id: "education", label: "Education", count: candidate.education.length },
    { id: "skills", label: "Skills", count: candidate.skills.length },
    { id: "output", label: "Raw JSON" },
  ];

  return (
    <Card>
      <div className="flex items-start justify-between gap-4 border-b border-line px-4 pb-3 pt-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-ink-900 text-[15px] font-700 text-white">
            {initials(candidate.fullName?.value)}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[16px] font-700 tracking-[-0.01em] text-ink-900">
                {candidate.fullName?.value ?? "Unknown Candidate"}
              </h2>
              {candidate.fullName && <ConfidenceBadge score={candidate.fullName.confidence} />}
            </div>
            <div className="flex items-center gap-2 text-2xs text-ink-400">
              <span className="font-mono">{candidate.candidateId ?? "—"}</span>
              {candidate.headline?.value && <span>· {candidate.headline.value}</span>}
            </div>
          </div>
        </div>
        <Badge tone={validation.ok ? "success" : "danger"}>
          {validation.ok ? <ShieldCheck className="h-3 w-3" /> : <ShieldAlert className="h-3 w-3" />}
          {validation.ok ? "Schema valid" : `${validation.error_count} errors`}
        </Badge>
      </div>

      <div className="border-b border-line px-2 py-1.5">
        <Tabs items={items} value={tab} onChange={setTab} />
      </div>

      <div className="px-4 py-4">
        {tab === "overview" && <CandidateOverview candidate={candidate} />}
        {tab === "experience" && <ExperienceTimeline candidate={candidate} />}
        {tab === "education" && <EducationTimeline candidate={candidate} />}
        {tab === "skills" && <SkillsCard candidate={candidate} />}
        {tab === "output" && (
          <div>
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-2xs text-ink-400">
                <BadgeCheck className="h-3.5 w-3.5" />
                {jsonMode === "output"
                  ? `Projected with "${titleCase(result.configName)}" config`
                  : "Full canonical record (confidence + provenance)"}
              </div>
              <div className="flex items-center rounded-lg border border-line p-0.5 text-2xs">
                <ToggleBtn active={jsonMode === "output"} onClick={() => setJsonMode("output")}>
                  Projection Output
                </ToggleBtn>
                <ToggleBtn active={jsonMode === "canonical"} onClick={() => setJsonMode("canonical")}>
                  Canonical
                </ToggleBtn>
              </div>
            </div>
            <JsonViewer
              data={jsonMode === "output" ? result.selectedDoc.candidate : result.explainDoc.candidate}
              fileName={`candidate-${jsonMode}.json`}
            />
          </div>
        )}
      </div>
    </Card>
  );
}

function ToggleBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={
        "rounded-md px-2 py-1 font-500 transition-colors " +
        (active ? "bg-ink-100 text-ink-800" : "text-ink-400 hover:text-ink-700")
      }
    >
      {children}
    </button>
  );
}

function initials(name?: string): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}
