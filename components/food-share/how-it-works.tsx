"use client"

import { motion } from "framer-motion"
import { UserPlus, Search, MessageCircle } from "lucide-react"
import { useLocale } from "@/contexts/locale-context"

export function HowItWorks() {
  const { t } = useLocale()

  const steps = [
    { icon: UserPlus, title: t("howItWorks.step1Title"), desc: t("howItWorks.step1Desc") },
    { icon: Search, title: t("howItWorks.step2Title"), desc: t("howItWorks.step2Desc") },
    { icon: MessageCircle, title: t("howItWorks.step3Title"), desc: t("howItWorks.step3Desc") },
  ]

  return (
    <section id="how-it-works" className="py-16 lg:py-24 bg-muted/20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-12"
        >
          <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-secondary/10 border border-secondary/20 text-sm font-medium text-secondary mb-4">
            {t("howItWorks.badge")}
          </span>
          <h2 className="text-3xl lg:text-4xl font-bold mb-4">{t("howItWorks.title")}</h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">{t("howItWorks.subtitle")}</p>
        </motion.div>

        <div className="grid md:grid-cols-3 gap-8">
          {steps.map((step, i) => (
            <motion.div
              key={step.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="relative glass rounded-2xl p-8 text-center"
            >
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center mx-auto mb-5 shadow-lg">
                <step.icon className="w-7 h-7 text-primary-foreground" />
              </div>
              <span className="absolute top-4 right-4 text-4xl font-bold text-primary/10">
                {i + 1}
              </span>
              <h3 className="text-lg font-bold mb-2">{step.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{step.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
