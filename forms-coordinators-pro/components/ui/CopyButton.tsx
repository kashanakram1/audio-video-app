"use client";

import { useState } from "react";

interface CopyButtonProps {
  value: string;
  label?: string;
  className?: string;
  /** Visual style: "solid" (orange), "outline", or "ghost". */
  variant?: "solid" | "outline" | "ghost";
}

export function CopyButton({ value, label = "Copy", className = "", variant = "outline" }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Fallback for older browsers / insecure contexts.
      const ta = document.createElement("textarea");
      ta.value = value;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  const base =
    "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors focus-brand disabled:opacity-60";
  const styles =
    variant === "solid"
      ? "bg-brand text-white hover:bg-brand-dark"
      : variant === "ghost"
        ? "text-navy hover:bg-cloud"
        : "border border-line text-navy hover:border-brand hover:text-brand";

  return (
    <button type="button" onClick={copy} className={`${base} ${styles} ${className}`} aria-live="polite">
      {copied ? "✓ Copied" : label}
    </button>
  );
}
