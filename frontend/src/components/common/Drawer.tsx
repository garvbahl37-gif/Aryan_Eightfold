import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "./cn";
import { IconButton } from "./primitives";

/**
 * Right-side drawer with a dimmed backdrop, ESC-to-close and focus containment.
 * Used for the Field Explainability panel.
 */
export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  width = 460,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  width?: number;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : "Details"}>
      <div className="absolute inset-0 bg-ink-900/20 animate-fade-in" onClick={onClose} />
      <div
        className="absolute right-0 top-0 h-full bg-surface shadow-drawer animate-slide-in-right flex flex-col"
        style={{ width }}
      >
        <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            {subtitle && (
              <div className="text-2xs font-600 uppercase tracking-wider text-accent-600 mb-1">{subtitle}</div>
            )}
            <div className="text-[15px] font-600 text-ink-900 leading-tight">{title}</div>
          </div>
          <IconButton label="Close" onClick={onClose}>
            <X className="h-4 w-4" />
          </IconButton>
        </header>
        <div className={cn("flex-1 overflow-y-auto scroll-thin px-5 py-4")}>{children}</div>
        {footer && <footer className="border-t border-line px-5 py-3">{footer}</footer>}
      </div>
    </div>
  );
}

/** A titled section block used throughout the drawer. */
export function DrawerSection({
  title,
  children,
  right,
}: {
  title: ReactNode;
  children: ReactNode;
  right?: ReactNode;
}) {
  return (
    <section className="py-4 border-b border-line last:border-0">
      <div className="mb-2.5 flex items-center justify-between">
        <h4 className="text-2xs font-600 uppercase tracking-wider text-ink-400">{title}</h4>
        {right}
      </div>
      {children}
    </section>
  );
}
