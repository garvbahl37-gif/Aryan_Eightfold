import { useMemo, useState } from "react";
import { ChevronRight, Download, FoldVertical, Search, UnfoldVertical } from "lucide-react";
import { cn } from "@/components/common/cn";
import { CopyButton } from "@/components/common/CopyButton";

type Json = unknown;

function isContainer(v: Json): v is object {
  return v !== null && typeof v === "object";
}

/** Collect every container path (object/array) for expand-all. */
function collectPaths(value: Json, path = "$", acc: string[] = []): string[] {
  if (isContainer(value)) {
    acc.push(path);
    const entries = Array.isArray(value) ? value.map((v, i) => [i, v] as const) : Object.entries(value);
    for (const [k, v] of entries) collectPaths(v, `${path}.${k}`, acc);
  }
  return acc;
}

/** Ancestor container paths of any value matching the query (for search-expand). */
function matchPaths(value: Json, query: string, path = "$", acc = new Set<string>()): boolean {
  const q = query.toLowerCase();
  if (isContainer(value)) {
    let childMatched = false;
    const entries = Array.isArray(value) ? value.map((v, i) => [i, v] as const) : Object.entries(value);
    for (const [k, v] of entries) {
      const keyMatch = String(k).toLowerCase().includes(q);
      const sub = matchPaths(v, query, `${path}.${k}`, acc);
      if (keyMatch || sub) childMatched = true;
    }
    if (childMatched) acc.add(path);
    return childMatched;
  }
  return String(value).toLowerCase().includes(q);
}

export function JsonViewer({ data, fileName = "candidate.json" }: { data: Json; fileName?: string }) {
  const json = useMemo(() => JSON.stringify(data, null, 2), [data]);
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(["$", "$.candidate"]));

  const searchOpen = useMemo(() => {
    if (!query.trim()) return null;
    const acc = new Set<string>();
    matchPaths(data, query.trim(), "$", acc);
    acc.add("$");
    return acc;
  }, [data, query]);

  const download = () => {
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggle = (path: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(path) ? next.delete(path) : next.add(path);
      return next;
    });

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="flex items-center gap-2 border-b border-line bg-canvas/60 px-3 py-2">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search keys & values…"
            className="h-7 w-full rounded-lg border border-line bg-surface pl-8 pr-3 text-2xs text-ink-700 outline-none focus:border-accent"
          />
        </div>
        <button
          onClick={() => setExpanded(new Set(collectPaths(data)))}
          className="flex h-7 items-center gap-1 rounded-lg border border-line px-2 text-2xs text-ink-600 hover:bg-ink-50"
          title="Expand all"
        >
          <UnfoldVertical className="h-3.5 w-3.5" /> Expand
        </button>
        <button
          onClick={() => setExpanded(new Set(["$"]))}
          className="flex h-7 items-center gap-1 rounded-lg border border-line px-2 text-2xs text-ink-600 hover:bg-ink-50"
          title="Collapse all"
        >
          <FoldVertical className="h-3.5 w-3.5" /> Collapse
        </button>
        <CopyButton text={json} />
        <button
          onClick={download}
          className="flex h-7 items-center gap-1 rounded-lg border border-line px-2 text-2xs text-ink-600 hover:bg-ink-50"
        >
          <Download className="h-3.5 w-3.5" /> JSON
        </button>
      </div>

      <div className="max-h-[440px] overflow-auto scroll-thin p-3 font-mono text-2xs leading-relaxed">
        <JsonNode
          k={null}
          value={data}
          path="$"
          depth={0}
          isLast
          expanded={expanded}
          searchOpen={searchOpen}
          query={query.trim().toLowerCase()}
          toggle={toggle}
        />
      </div>
    </div>
  );
}

function JsonNode({
  k,
  value,
  path,
  depth,
  isLast,
  expanded,
  searchOpen,
  query,
  toggle,
}: {
  k: string | number | null;
  value: Json;
  path: string;
  depth: number;
  isLast: boolean;
  expanded: Set<string>;
  searchOpen: Set<string> | null;
  query: string;
  toggle: (p: string) => void;
}) {
  const container = isContainer(value);
  const open = searchOpen ? searchOpen.has(path) : expanded.has(path);
  const keyEl = k !== null ? <Key name={String(k)} query={query} /> : null;

  if (!container) {
    return (
      <div style={{ paddingLeft: depth * 14 }} className="whitespace-pre-wrap">
        {keyEl}
        <Primitive value={value} query={query} />
        {!isLast && <span className="text-ink-300">,</span>}
      </div>
    );
  }

  const isArray = Array.isArray(value);
  const entries = isArray
    ? (value as Json[]).map((v, i) => [i, v] as const)
    : Object.entries(value as Record<string, Json>);
  const open0 = isArray ? "[" : "{";
  const close0 = isArray ? "]" : "}";

  return (
    <div>
      <div
        style={{ paddingLeft: depth * 14 }}
        className="flex cursor-pointer items-center hover:bg-ink-50/60 rounded"
        onClick={() => toggle(path)}
      >
        <ChevronRight
          className={cn("mr-0.5 h-3 w-3 shrink-0 text-ink-400 transition-transform", open && "rotate-90")}
        />
        {keyEl}
        <span className="text-ink-400">{open0}</span>
        {!open && (
          <span className="text-ink-300">
            {" "}
            {entries.length} {isArray ? "items" : "keys"} {close0}
            {!isLast && ","}
          </span>
        )}
      </div>
      {open && (
        <>
          {entries.map(([ck, cv], i) => (
            <JsonNode
              key={ck}
              k={isArray ? null : ck}
              value={cv}
              path={`${path}.${ck}`}
              depth={depth + 1}
              isLast={i === entries.length - 1}
              expanded={expanded}
              searchOpen={searchOpen}
              query={query}
              toggle={toggle}
            />
          ))}
          <div style={{ paddingLeft: depth * 14 }} className="text-ink-400">
            {close0}
            {!isLast && <span className="text-ink-300">,</span>}
          </div>
        </>
      )}
    </div>
  );
}

function Key({ name, query }: { name: string; query: string }) {
  return (
    <span className="text-ink-600">
      <Highlight text={`"${name}"`} query={query} />
      <span className="text-ink-300">: </span>
    </span>
  );
}

function Primitive({ value, query }: { value: Json; query: string }) {
  if (value === null) return <span className="text-ink-400">null</span>;
  if (typeof value === "number") return <span className="text-accent-600 tnum"><Highlight text={String(value)} query={query} /></span>;
  if (typeof value === "boolean") return <span className="text-warn">{String(value)}</span>;
  return (
    <span className="text-ink-800">
      "<Highlight text={String(value)} query={query} />"
    </span>
  );
}

function Highlight({ text, query }: { text: string; query: string }) {
  if (!query) return <>{text}</>;
  const idx = text.toLowerCase().indexOf(query);
  if (idx === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded bg-warn-soft px-0.5 text-ink-900">{text.slice(idx, idx + query.length)}</mark>
      {text.slice(idx + query.length)}
    </>
  );
}
