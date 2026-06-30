import { Briefcase, GraduationCap } from "lucide-react";
import { EmptyState } from "@/components/common/feedback";
import { Badge } from "@/components/common/primitives";
import { dateRange } from "@/lib/format";
import type { CanonicalCandidate } from "@/types/domain";

function TimelineItem({
  title,
  subtitle,
  range,
  current,
  description,
  last,
}: {
  title: string;
  subtitle?: string;
  range: string;
  current?: boolean;
  description?: string | null;
  last: boolean;
}) {
  return (
    <div className="relative flex gap-3.5 pb-5 last:pb-0">
      {/* rail */}
      <div className="relative flex flex-col items-center">
        <span className="z-10 mt-1 h-2.5 w-2.5 rounded-full border-2 border-accent bg-surface" />
        {!last && <span className="absolute top-1 h-full w-px bg-line" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <div className="text-[13px] font-600 text-ink-900">{title}</div>
          {current && <Badge tone="success">Current</Badge>}
        </div>
        {subtitle && <div className="text-[13px] text-ink-600">{subtitle}</div>}
        <div className="mt-0.5 font-mono text-2xs text-ink-400">{range}</div>
        {description && <p className="mt-1.5 text-2xs leading-relaxed text-ink-500">{description}</p>}
      </div>
    </div>
  );
}

export function ExperienceTimeline({ candidate }: { candidate: CanonicalCandidate }) {
  if (candidate.experience.length === 0)
    return <EmptyState icon={<Briefcase className="h-5 w-5" />} title="No experience extracted" />;

  return (
    <div className="px-1">
      {candidate.experience.map((e, i) => (
        <TimelineItem
          key={i}
          title={e.title ?? "—"}
          subtitle={e.company ?? undefined}
          range={dateRange(e.start_date, e.end_date, e.is_current)}
          current={e.is_current}
          description={e.description}
          last={i === candidate.experience.length - 1}
        />
      ))}
    </div>
  );
}

export function EducationTimeline({ candidate }: { candidate: CanonicalCandidate }) {
  if (candidate.education.length === 0)
    return <EmptyState icon={<GraduationCap className="h-5 w-5" />} title="No education extracted" />;

  return (
    <div className="px-1">
      {candidate.education.map((e, i) => (
        <TimelineItem
          key={i}
          title={e.degree ?? e.institution ?? "—"}
          subtitle={[e.field_of_study, e.degree ? e.institution : null].filter(Boolean).join(" · ") || undefined}
          range={dateRange(e.start_date, e.end_date)}
          last={i === candidate.education.length - 1}
        />
      ))}
    </div>
  );
}
