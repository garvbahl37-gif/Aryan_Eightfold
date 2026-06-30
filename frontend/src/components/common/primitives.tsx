/**
 * Core visual primitives shared across the console. Kept together so the design
 * language (radii, borders, spacing, the single blue accent) stays consistent.
 */
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "./cn";

/* ── Card ──────────────────────────────────────────────────────────────── */
export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("card", className)}>{children}</div>;
}

export function CardHeader({
  title,
  subtitle,
  icon,
  actions,
  className,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center justify-between gap-3 px-4 py-3", className)}>
      <div className="flex items-center gap-2.5 min-w-0">
        {icon && <span className="text-ink-400 shrink-0">{icon}</span>}
        <div className="min-w-0">
          <h3 className="text-[13px] font-600 text-ink-800 leading-tight truncate">{title}</h3>
          {subtitle && <p className="text-2xs text-ink-400 mt-0.5 truncate">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex items-center gap-1.5 shrink-0">{actions}</div>}
    </div>
  );
}

/* ── Button ────────────────────────────────────────────────────────────── */
type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const VARIANT: Record<Variant, string> = {
  primary: "bg-accent text-accent-fg hover:bg-accent-600 active:bg-accent-600 shadow-sm",
  secondary: "bg-surface text-ink-700 border border-line hover:bg-ink-50 active:bg-ink-100",
  ghost: "text-ink-600 hover:bg-ink-50 active:bg-ink-100",
  danger: "bg-surface text-danger border border-danger/30 hover:bg-danger-50",
};
const SIZE: Record<Size, string> = {
  sm: "h-7 px-2.5 text-2xs gap-1.5 rounded-lg",
  md: "h-9 px-3.5 text-[13px] gap-2 rounded-lg",
  lg: "h-11 px-4 text-sm gap-2 rounded-xl",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", loading, icon, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center font-500 transition-colors duration-150",
        "disabled:opacity-50 disabled:cursor-not-allowed select-none whitespace-nowrap",
        VARIANT[variant],
        SIZE[size],
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : icon}
      {children}
    </button>
  );
});

/* ── IconButton ────────────────────────────────────────────────────────── */
export const IconButton = forwardRef<HTMLButtonElement, ButtonProps & { label: string }>(
  function IconButton({ label, className, children, ...rest }, ref) {
    return (
      <button
        ref={ref}
        aria-label={label}
        title={label}
        className={cn(
          "inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-500",
          "hover:bg-ink-50 hover:text-ink-700 transition-colors duration-150",
          className,
        )}
        {...rest}
      >
        {children}
      </button>
    );
  },
);

/* ── Badge ─────────────────────────────────────────────────────────────── */
type Tone = "neutral" | "accent" | "success" | "warn" | "danger";
const BADGE_TONE: Record<Tone, string> = {
  neutral: "bg-ink-50 text-ink-600 border-ink-100",
  accent: "bg-accent-50 text-accent-600 border-accent-100",
  success: "bg-success-soft text-success border-success/20",
  warn: "bg-warn-soft text-warn border-warn/20",
  danger: "bg-danger-soft text-danger border-danger/20",
};

export function Badge({
  tone = "neutral",
  children,
  className,
  mono,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
  mono?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-2xs font-500 leading-none",
        mono && "font-mono",
        BADGE_TONE[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/* ── StatusDot ─────────────────────────────────────────────────────────── */
export function StatusDot({
  tone = "neutral",
  pulse,
}: {
  tone?: Tone;
  pulse?: boolean;
}) {
  const color: Record<Tone, string> = {
    neutral: "bg-ink-300",
    accent: "bg-accent",
    success: "bg-success",
    warn: "bg-warn",
    danger: "bg-danger",
  };
  return (
    <span className="relative inline-flex h-2 w-2">
      {pulse && (
        <span className={cn("absolute inline-flex h-full w-full rounded-full opacity-60 animate-ping", color[tone])} />
      )}
      <span className={cn("relative inline-flex h-2 w-2 rounded-full", color[tone])} />
    </span>
  );
}

/* ── Spinner ───────────────────────────────────────────────────────────── */
export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("animate-spin text-accent", className)} />;
}

/* ── Section label ─────────────────────────────────────────────────────── */
export function SectionLabel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("text-2xs font-600 uppercase tracking-wider text-ink-400", className)}>
      {children}
    </div>
  );
}

/* ── KeyValue row ──────────────────────────────────────────────────────── */
export function KeyValue({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <span className="text-2xs text-ink-400">{label}</span>
      <span className="text-[13px] text-ink-700 tnum text-right">{children}</span>
    </div>
  );
}
