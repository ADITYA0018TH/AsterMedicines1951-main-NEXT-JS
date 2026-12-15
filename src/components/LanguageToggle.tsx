"use client";

import { Languages } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

/** One-tap English/Hindi switch. Shows the language you would switch to. */
export default function LanguageToggle({ className, compact = false }: { className?: string; compact?: boolean }) {
  const { language, setLanguage } = useLanguage();
  const next = language === "hi" ? "en" : "hi";
  const label = next === "hi" ? "हिंदी" : "English";

  return (
    <button
      type="button"
      onClick={() => setLanguage(next)}
      lang={next}
      aria-label={next === "hi" ? "हिंदी में देखें (View in Hindi)" : "View in English (अंग्रेज़ी में देखें)"}
      title={next === "hi" ? "हिंदी में देखें" : "View in English"}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-full border border-black/10 dark:border-white/15 bg-white/40 dark:bg-black/20 font-semibold text-black dark:text-white transition-colors hover:border-brand-accent hover:text-brand-accent",
        compact ? "h-9 px-2.5 text-[11px]" : "h-9 px-3 text-xs",
        className
      )}
    >
      <Languages className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
