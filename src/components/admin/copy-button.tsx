"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyButton({ value, label = "Copier le lien" }: { value: string; label?: string }) {
  const [copie, setCopie] = useState(false);

  async function copier() {
    try {
      await navigator.clipboard.writeText(value);
      setCopie(true);
      window.setTimeout(() => setCopie(false), 1800);
    } catch {
      // Le presse-papiers peut être bloqué par le navigateur.
    }
  }

  return (
    <button
      type="button"
      onClick={copier}
      className="inline-flex items-center gap-1.5 rounded-lg border border-surface px-2.5 py-1.5 text-xs font-semibold text-ink-600 transition hover:border-brand-400 hover:text-brand-700 dark:text-ink-300"
    >
      {copie ? <Check className="h-3.5 w-3.5 text-brand-600" /> : <Copy className="h-3.5 w-3.5" />}
      {copie ? "Copié" : label}
    </button>
  );
}
