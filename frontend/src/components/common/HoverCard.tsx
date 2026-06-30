import { useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "./cn";

interface Rect {
  top: number;
  left: number;
  placement: "top" | "bottom";
}

/**
 * Lightweight hover/focus floating panel rendered in a portal (so it never gets
 * clipped by overflow). Prefers below the trigger, flips above near the bottom,
 * and clamps horizontally to the viewport. Used for pipeline-node detail panels
 * and provenance popovers.
 */
export function HoverCard({
  trigger,
  children,
  width = 300,
  className,
}: {
  trigger: ReactNode;
  children: ReactNode;
  width?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [rect, setRect] = useState<Rect | null>(null);

  const show = () => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const margin = 8;
    const below = window.innerHeight - r.bottom;
    const placement: "top" | "bottom" = below < 240 && r.top > below ? "top" : "bottom";
    let left = r.left + r.width / 2 - width / 2;
    left = Math.max(margin, Math.min(left, window.innerWidth - width - margin));
    const top = placement === "bottom" ? r.bottom + 8 : r.top - 8;
    setRect({ top, left, placement });
  };
  const hide = () => setRect(null);

  return (
    <span
      ref={ref}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      tabIndex={0}
      className="inline-flex outline-none"
    >
      {trigger}
      {rect &&
        createPortal(
          <div
            className={cn(
              "fixed z-[60] rounded-xl border border-line bg-surface shadow-pop animate-fade-up",
              className,
            )}
            style={{
              top: rect.top,
              left: rect.left,
              width,
              transform: rect.placement === "top" ? "translateY(-100%)" : undefined,
            }}
            role="tooltip"
          >
            {children}
          </div>,
          document.body,
        )}
    </span>
  );
}
