"use client"

import { motion } from "framer-motion"
import { useLocale } from "@/contexts/locale-context"
import type { LocaleCode } from "@/lib/types/food-share"

export function LocaleToggle() {
  const { locale, setLocale } = useLocale()

  const btn = (code: LocaleCode, label: string) => (
    <button
      type="button"
      onClick={() => setLocale(code)}
      className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors ${
        locale === code
          ? "bg-primary text-primary-foreground"
          : "text-muted-foreground hover:text-foreground"
      }`}
      aria-pressed={locale === code}
    >
      {label}
    </button>
  )

  return (
    <motion.div
      className="flex items-center gap-0.5 p-1 rounded-xl bg-muted/80 border border-border/50"
      whileTap={{ scale: 0.98 }}
    >
      {btn("tr", "TR")}
      {btn("en", "EN")}
    </motion.div>
  )
}
