/** Small, pure formatting helpers. */

export function formatMs(seconds: number | null | undefined): string {
  if (seconds == null) return "—";
  const ms = seconds * 1000;
  if (ms < 1) return "<1 ms";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function formatMonth(value: string | null | undefined): string {
  if (!value) return "";
  // Expecting YYYY-MM.
  const m = /^(\d{4})-(\d{2})$/.exec(value);
  if (!m) return value;
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  const idx = Number(m[2]) - 1;
  return `${months[idx] ?? m[2]} ${m[1]}`;
}

export function dateRange(start?: string | null, end?: string | null, current?: boolean): string {
  const s = formatMonth(start);
  const e = current ? "Present" : formatMonth(end);
  if (s && e) return `${s} — ${e}`;
  return s || e || "—";
}

export function titleCase(value: string): string {
  return value
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function pluralize(n: number, singular: string, plural?: string): string {
  return `${n} ${n === 1 ? singular : (plural ?? singular + "s")}`;
}

export function truncate(value: string, max = 64): string {
  return value.length > max ? value.slice(0, max - 1) + "…" : value;
}

export function asString(value: unknown): string {
  if (value == null) return "—";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}
