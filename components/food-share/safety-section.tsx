"use client"

import { motion } from "framer-motion"
import { ShieldCheck } from "lucide-react"
import { useLocale } from "@/contexts/locale-context"

export function SafetySection() {
  const { t } = useLocale()

  const tips = [
    t("safety.tip1"),
    t("safety.tip2"),
    t("safety.tip3"),
    t("safety.tip4"),
  ]

  return (
    <section id="safety" className="py-16 lg:py-24">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="glass rounded-3xl p-8 lg:p-10"
        >
          <div className="flex items-center gap-4 mb-6">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-secondary to-primary flex items-center justify-center">
              <ShieldCheck className="w-6 h-6 text-primary-foreground" />
            </div>
            <div>
              <p className="text-sm font-medium text-primary uppercase tracking-wide">
                {t("safety.badge")}
              </p>
              <h2 className="text-2xl font-bold">{t("safety.title")}</h2>
            </div>
          </div>
          <ul className="space-y-3">
            {tips.map((tip, i) => (
              <motion.li
                key={i}
                initial={{ opacity: 0, x: -12 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.06 }}
                className="flex gap-3 text-muted-foreground"
              >
                <span className="text-primary font-bold shrink-0">•</span>
                <span>{tip}</span>
              </motion.li>
            ))}
          </ul>
        </motion.div>
      </div>
    </section>
  )
}
