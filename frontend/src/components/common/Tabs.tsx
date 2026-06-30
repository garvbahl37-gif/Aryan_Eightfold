import type { ReactNode } from "react";
import { cn } from "./cn";

export interface TabItem<T extends string> {
  id: T;
  label: ReactNode;
  count?: number;
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  className,
}: {
  items: TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-0.5", className)} role="tablist">
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={cn(
              "relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-500 transition-colors duration-150",
              active ? "bg-ink-50 text-ink-900" : "text-ink-500 hover:text-ink-800 hover:bg-ink-50/60",
            )}
          >
            {item.label}
            {item.count != null && (
              <span
                className={cn(
                  "rounded px-1 text-2xs font-600 tnum",
                  active ? "bg-ink-200/70 text-ink-700" : "bg-ink-100 text-ink-400",
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
