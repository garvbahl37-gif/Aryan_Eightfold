import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "./primitives";

export function CopyButton({
  text,
  label = "Copy",
  size = "sm",
}: {
  text: string;
  label?: string;
  size?: "sm" | "md";
}) {
  const [copied, setCopied] = useState(false);
  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      /* clipboard unavailable — silently ignore */
    }
  };
  return (
    <Button
      variant="secondary"
      size={size}
      onClick={onCopy}
      icon={copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
    >
      {copied ? "Copied" : label}
    </Button>
  );
}
