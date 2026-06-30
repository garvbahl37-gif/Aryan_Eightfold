/** Resolves the icon names referenced by data (slots, pipeline stages). */
import {
  BadgeCheck,
  Braces,
  CopyCheck,
  FileInput,
  FileText,
  Fingerprint,
  Gauge,
  Github,
  LayoutGrid,
  Plug,
  ScanSearch,
  Scale,
  Sheet,
  ShieldCheck,
  Shuffle,
  StickyNote,
  Wand2,
  type LucideIcon,
} from "lucide-react";

const REGISTRY: Record<string, LucideIcon> = {
  FileText,
  Sheet,
  Braces,
  Github,
  StickyNote,
  ScanSearch,
  Plug,
  FileInput,
  Shuffle,
  Wand2,
  CopyCheck,
  Scale,
  Gauge,
  Fingerprint,
  LayoutGrid,
  ShieldCheck,
  BadgeCheck,
};

export function Icon({ name, className }: { name: string; className?: string }) {
  const Cmp = REGISTRY[name] ?? FileText;
  return <Cmp className={className} />;
}
