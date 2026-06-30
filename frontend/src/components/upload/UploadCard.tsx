import { useRef, useState } from "react";
import { Check, UploadCloud, X } from "lucide-react";
import { Icon } from "@/components/common/Icon";
import { cn } from "@/components/common/cn";
import { acceptAttr, humanSize, type SlotDef, validateFile } from "@/lib/slots";
import { useAppStore } from "@/store/useAppStore";

export function UploadCard({ slot }: { slot: SlotDef }) {
  const file = useAppStore((s) => s.files[slot.key]);
  const setFile = useAppStore((s) => s.setFile);
  const removeFile = useAppStore((s) => s.removeFile);

  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accept = (f: File) => {
    const err = validateFile(slot, f);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setFile(slot.key, f);
  };

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) accept(f);
    e.target.value = "";
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f) accept(f);
  };

  if (file) {
    return (
      <div className="group flex items-center gap-2.5 rounded-xl border border-line bg-surface px-3 py-2.5 transition-colors hover:border-ink-200">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-50 text-accent-600">
          <Icon name={slot.icon} className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[13px] font-500 text-ink-800">{file.name}</span>
            <Check className="h-3 w-3 shrink-0 text-success" />
          </div>
          <div className="text-2xs text-ink-400">
            {slot.label} · {humanSize(file.size)}
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => inputRef.current?.click()}
            className="rounded-md px-1.5 py-1 text-2xs font-500 text-ink-400 hover:bg-ink-50 hover:text-ink-700"
          >
            Replace
          </button>
          <button
            aria-label={`Remove ${slot.label}`}
            onClick={() => removeFile(slot.key)}
            className="rounded-md p-1 text-ink-400 hover:bg-ink-50 hover:text-danger"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <input ref={inputRef} type="file" accept={acceptAttr(slot.accept)} className="hidden" onChange={onPick} />
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "flex w-full items-center gap-2.5 rounded-xl border border-dashed px-3 py-2.5 text-left transition-all duration-150",
          dragging
            ? "border-accent bg-accent-50"
            : error
              ? "border-danger/40 bg-danger-50/40"
              : "border-line bg-canvas/40 hover:border-ink-200 hover:bg-ink-50/50",
        )}
      >
        <span
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
            dragging ? "bg-accent text-white" : "bg-ink-50 text-ink-400",
          )}
        >
          <Icon name={slot.icon} className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-500 text-ink-700">{slot.label}</div>
          <div className="flex items-center gap-1 text-2xs text-ink-400">
            <UploadCloud className="h-3 w-3" />
            {dragging ? "Drop to upload" : `Drag & drop or click · ${slot.hint}`}
          </div>
        </div>
      </button>
      {error && <div className="mt-1 px-1 text-2xs text-danger">{error}</div>}
      <input ref={inputRef} type="file" accept={acceptAttr(slot.accept)} className="hidden" onChange={onPick} />
    </div>
  );
}
