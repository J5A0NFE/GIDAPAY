"use client"

import { motion } from "framer-motion"
import { TrendingUp, MapPin, Leaf, Share2, Star } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useFoodShare } from "@/contexts/food-share-context"
import { useLocale } from "@/contexts/locale-context"

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.08 },
  },
}

const item = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0 },
}

export function DashboardStats() {
  const { dashboard } = useFoodShare()
  const { t, categoryLabel } = useLocale()

  const topCatKey = dashboard.topCategory?.key
  const topCatLabel = topCatKey ? categoryLabel(topCatKey) : "—"

  const dashboardStats = [
    { icon: TrendingUp, value: String(dashboard.total), label: t("stats.total") },
    {
      icon: Leaf,
      value: `${dashboard.rescuePct}%`,
      label: t("stats.rescueRate"),
      sub: t("stats.reserved", { count: dashboard.reservedCount }),
    },
    { icon: Leaf, value: dashboard.co2, label: t("stats.co2") },
    { icon: MapPin, value: String(dashboard.active), label: t("stats.active") },
    {
      icon: Share2,
      value: topCatLabel,
      label: t("stats.topCategory"),
      sub: dashboard.topCategory
        ? t("stats.itemsCount", { count: dashboard.topCategory.count })
        : "",
    },
    {
      icon: MapPin,
      value: dashboard.topCity?.name ?? "—",
      label: t("stats.topCity"),
      sub: dashboard.topCity
        ? t("stats.itemsCount", { count: dashboard.topCity.count })
        : "",
    },
  ]

  return (
    <section id="stats" className="py-16 lg:py-24 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-muted/30 via-background to-background -z-10" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-12"
        >
          <motion.div
            initial={{ scale: 0 }}
            whileInView={{ scale: 1 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-4"
          >
            <Share2 className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium text-primary">{t("stats.badge")}</span>
          </motion.div>
          <h2 className="text-3xl lg:text-4xl font-bold mb-4 text-balance">{t("stats.title")}</h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">{t("stats.subtitle")}</p>
        </motion.div>

        <motion.div
          variants={container}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true }}
          className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4"
        >
          {dashboardStats.map((stat, index) => (
            <motion.div
              key={stat.label}
              variants={item}
              whileHover={{ y: -5, scale: 1.02 }}
              className="group relative glass rounded-2xl p-5 text-center cursor-pointer overflow-hidden"
            >
              <motion.div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-secondary/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

              <motion.div
                className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary/10 to-secondary/10 flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform duration-300"
                whileHover={{ rotate: 5 }}
              >
                <stat.icon className="w-6 h-6 text-primary" />
              </motion.div>

              <motion.p
                className="text-lg lg:text-xl font-bold text-foreground mb-1 line-clamp-2 break-words"
                initial={{ scale: 0.5 }}
                whileInView={{ scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: 0.05 * index, type: "spring" }}
              >
                {stat.value}
              </motion.p>

              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider mb-1">
                {stat.label}
              </p>
              {"sub" in stat && stat.sub && (
                <p className="text-[10px] text-muted-foreground">{stat.sub}</p>
              )}
            </motion.div>
          ))}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.4 }}
          className="mt-12 relative"
        >
          <div className="glass rounded-3xl p-8 lg:p-10 overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-primary/10 to-secondary/10 rounded-full blur-3xl -z-10" />

            <div className="flex flex-col lg:flex-row items-center justify-between gap-6">
              <div className="flex items-center gap-4">
                <motion.div
                  className="w-16 h-16 rounded-2xl bg-gradient-to-br from-accent to-secondary flex items-center justify-center shadow-lg shadow-accent/30"
                  animate={{ rotate: [0, 10, -10, 0] }}
                  transition={{ duration: 4, repeat: Infinity }}
                >
                  <Star className="w-8 h-8 text-white" />
                </motion.div>
                <div>
                  <h3 className="text-xl lg:text-2xl font-bold">{t("stats.ctaTitle")}</h3>
                  <p className="text-muted-foreground">{t("stats.ctaDesc")}</p>
                </div>
              </div>

              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Button
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-primary to-secondary text-primary-foreground font-semibold shadow-lg shadow-primary/30 hover:shadow-xl transition-shadow"
                  onClick={() =>
                    document.getElementById("listings")?.scrollIntoView({ behavior: "smooth" })
                  }
                >
                  {t("stats.ctaButton")}
                </Button>
              </motion.div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
