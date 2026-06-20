"use client"

import { motion } from "framer-motion"
import { useFoodShare } from "@/contexts/food-share-context"
import { useLocale } from "@/contexts/locale-context"
import { useMemo } from "react"

export function CityLeaderboard() {
  const { listings } = useFoodShare()
  const { t } = useLocale()

  const rows = useMemo(() => {
    const ci: Record<
      string,
      { city: string; country: string; total: number; active: number }
    > = {}
    listings.forEach((p) => {
      if (!p.city) return
      const k = `${p.city}|${p.country || ""}`
      if (!ci[k])
        ci[k] = { city: p.city, country: p.country || "", total: 0, active: 0 }
      ci[k].total++
      if (p.status === "available") ci[k].active++
    })
    const sorted = Object.values(ci).sort((a, b) => b.total - a.total).slice(0, 8)
    const max = sorted[0]?.total || 1
    return sorted.map((c, i) => ({ ...c, max, rank: i }))
  }, [listings])

  return (
    <section className="py-12 border-y border-border bg-muted/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mb-6"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-primary mb-1">
            🏆 {t("cityLeaderboard.badge")}
          </p>
          <h2 className="text-2xl font-bold">{t("cityLeaderboard.title")}</h2>
          <p className="text-sm text-muted-foreground mt-1">{t("cityLeaderboard.subtitle")}</p>
        </motion.div>
        <div className="space-y-2">
          {rows.map((c) => (
            <div
              key={c.city + c.country}
              className="flex items-center gap-3 rounded-xl border border-border bg-background/80 px-4 py-3"
            >
              <span className="font-bold text-lg w-8">
                {["🥇", "🥈", "🥉"][c.rank] ?? c.rank + 1}
              </span>
              <div className="flex-1 min-w-0">
                <p className="font-semibold truncate">
                  {c.city}
                  <span className="text-muted-foreground font-normal text-sm ml-1">
                    {c.country}
                  </span>
                </p>
              </div>
              <div className="w-24 h-1.5 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-secondary to-primary rounded-full"
                  style={{ width: `${Math.round((c.total / c.max) * 100)}%` }}
                />
              </div>
              <span className="text-xs text-muted-foreground whitespace-nowrap">
                {t("cityLeaderboard.listings", { count: c.total })}
              </span>
            </div>
          ))}
          {rows.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-8">
              {t("map.noData")}
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
