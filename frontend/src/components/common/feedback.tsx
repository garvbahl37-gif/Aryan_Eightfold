/** Error / empty / loading feedback components. */
import type { ReactNode } from "react";
import { AlertTriangle, Inbox, RefreshCw, WifiOff } from "lucide-react";
import { cn } from "./cn";
import { Button, Spinner } from "./primitives";

export function ErrorBanner({
  title,
  message,
  onRetry,
  offline,
}: {
  title: string;
  message?: string;
  onRetry?: () => void;
  offline?: boolean;
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-danger/25 bg-danger-50 px-4 py-3 animate-fade-in">
      <span className="mt-0.5 text-danger">
        {offline ? <WifiOff className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-600 text-ink-900">{title}</div>
        {message && <div className="mt-0.5 text-2xs text-ink-600 break-words">{message}</div>}
      </div>
      {onRetry && (
        <Button size="sm" variant="secondary" icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-12 text-center", className)}>
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-ink-50/60 text-ink-300">
        {icon ?? <Inbox className="h-5 w-5" />}
      </div>
      <div className="text-[13px] font-600 text-ink-700">{title}</div>
      {description && <div className="mt-1 max-w-sm text-2xs text-ink-400 leading-relaxed">{description}</div>}
    </div>
  );
}

export function LoadingOverlay({ message }: { message?: string }) {
  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-surface/70 backdrop-blur-[1px] animate-fade-in">
      <Spinner className="h-6 w-6" />
      {message && <div className="text-2xs text-ink-500">{message}</div>}
    </div>
  );
}
