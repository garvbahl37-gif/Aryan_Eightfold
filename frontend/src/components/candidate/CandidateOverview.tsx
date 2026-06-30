import { MapPin, User } from "lucide-react";
import { FieldRow } from "./FieldRow";
import { ConfidenceMeter } from "@/components/common/confidence";
import type { CanonicalCandidate } from "@/types/domain";
import type { ResolvedField } from "@/types/domain";

/** Compose a synthetic location field from the resolved city/region/country. */
function locationField(c: CanonicalCandidate): ResolvedField | null {
  const base = c.locationCity ?? c.locationCountry ?? c.locationRegion;
  if (!base) return null;
  const parts = [c.locationCity?.value, c.locationRegion?.value, c.locationCountry?.value].filter(Boolean);
  return { ...base, key: "location_city", label: "Location", value: parts.join(", ") };
}

export function CandidateOverview({ candidate }: { candidate: CanonicalCandidate }) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div>
        <div className="mb-2 flex items-center gap-1.5 px-3 text-2xs font-600 uppercase tracking-wider text-ink-400">
          <User className="h-3.5 w-3.5" />
          Identity
        </div>
        <div className="space-y-0.5">
          <FieldRow field={candidate.fullName} label="Full Name" />
          <FieldRow field={candidate.headline} label="Headline" />
          <FieldRow field={candidate.yearsExperience} label="Years of Experience" />
          <FieldRow field={locationField(candidate)} label="Location" />
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center gap-1.5 px-3 text-2xs font-600 uppercase tracking-wider text-ink-400">
          <MapPin className="h-3.5 w-3.5" />
          Contact
        </div>
        <div className="space-y-0.5">
          <FieldRow field={candidate.primaryEmail} label="Primary Email" mono />
          <FieldRow field={candidate.primaryPhone} label="Primary Phone" mono />
          <FieldRow field={candidate.emails} label="All Emails" mono />
          <FieldRow field={candidate.phones} label="All Phones" mono />
          <FieldRow field={candidate.links} label="Links" mono />
        </div>
      </div>

      <div className="lg:col-span-2">
        <div className="rounded-xl border border-line bg-canvas/40 px-4 py-3.5">
          <ConfidenceMeter score={candidate.overallConfidence} size="lg" />
        </div>
      </div>
    </div>
  );
}
