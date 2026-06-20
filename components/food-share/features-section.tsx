"use client"

import { motion } from "framer-motion"
import { Leaf, Globe, Users, Shield } from "lucide-react"
import { useLocale } from "@/contexts/locale-context"

export function FeaturesSection() {
  const { t } = useLocale()

  const items = [
    { icon: Leaf, title: t("features.wasteTitle"), desc: t("features.wasteDesc") },
    { icon: Globe, title: t("features.co2Title"), desc: t("features.co2Desc") },
    { icon: Users, title: t("features.communityTitle"), desc: t("features.communityDesc") },
    { icon: Shield, title: t("features.chatTitle"), desc: t("features.chatDesc") },
  ]

  return (
    <section id="features" className="py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-12"
        >
          <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-sm font-medium text-primary mb-4">
            {t("features.badge")}
          </span>
          <h2 className="text-3xl lg:text-4xl font-bold mb-4">{t("features.title")}</h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">{t("features.subtitle")}</p>
        </motion.div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {items.map((item, i) => (
            <motion.div
              key={item.title}
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08 }}
              whileHover={{ y: -4 }}
              className="glass rounded-2xl p-6"
            >
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center mb-4">
                <item.icon className="w-6 h-6 text-primary" />
              </div>
              <h3 className="font-bold mb-2">{item.title}</h3>
              <p className="text-sm text-muted-foreground">{item.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
