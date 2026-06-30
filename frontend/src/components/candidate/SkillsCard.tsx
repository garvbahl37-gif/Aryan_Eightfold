import { Sparkles } from "lucide-react";
import { HoverCard } from "@/components/common/HoverCard";
import { ConfidenceBadge } from "@/components/common/confidence";
import { EmptyState } from "@/components/common/feedback";
import { SourceChips } from "./SourceChips";
import { SOURCE_DISPLAY } from "@/lib/sources";
import { useAppStore } from "@/store/useAppStore";
import type { CanonicalCandidate, SkillItem } from "@/types/domain";

export function SkillsCard({ candidate }: { candidate: CanonicalCandidate }) {
  const openField = useAppStore((s) => s.openField);
  const { skills, skillsField } = candidate;

  if (skills.length === 0) {
    return <EmptyState icon={<Sparkles className="h-5 w-5" />} title="No skills extracted" />;
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between px-1">
        <div className="flex items-center gap-2 text-2xs text-ink-400">
          <Sparkles className="h-3.5 w-3.5" />
          {skills.length} canonical skills · hover for provenance
        </div>
        {skillsField && (
          <button
            onClick={() => openField(skillsField)}
            className="text-2xs font-500 text-accent-600 hover:underline"
          >
            Explain →
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {skills.map((skill) => (
          <SkillChip key={skill.name} skill={skill} />
        ))}
      </div>
    </div>
  );
}

function SkillChip({ skill }: { skill: SkillItem }) {
  return (
    <HoverCard
      width={220}
      trigger={
        <span className="inline-flex cursor-default items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[13px] font-500 text-ink-700 transition-colors duration-150 hover:border-ink-200 hover:bg-ink-50">
          {skill.name}
          <SourceChips sources={skill.sources} max={3} />
        </span>
      }
    >
      <div className="p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[13px] font-600 text-ink-900">{skill.name}</span>
          <ConfidenceBadge score={skill.confidence} />
        </div>
        <div className="mb-1.5 text-2xs font-600 uppercase tracking-wider text-ink-400">Contributing sources</div>
        <div className="space-y-1">
          {skill.sources.length === 0 && <div className="text-2xs text-ink-400">No attribution</div>}
          {skill.sources.map((s) => (
            <div key={s} className="flex items-center gap-2 text-2xs text-ink-600">
              <span className="h-1.5 w-1.5 rounded-full bg-success" />
              {SOURCE_DISPLAY[s]}
            </div>
          ))}
        </div>
      </div>
    </HoverCard>
  );
}
