"use client"

/**
 * Profildeki "Etkim" ve "Unvanlar" bölümleri.
 * Rakamlar user_impact RPC'sinden gelir: ana sayfadaki istatistiklerle AYNI
 * kaynaktan (tamamlanmış işlemlerin kaydedilmiş değerleri) hesaplanır.
 */
import { useEffect, useState } from "react"
import { Leaf, Scale, Star } from "lucide-react"
import { useFoodShare } from "@/contexts/food-share-context"
import { useLocale } from "@/contexts/locale-context"
import { BADGES } from "@/lib/badges"
import { fetchBadges, fetchUserImpact, type UserImpact } from "@/lib/api/profiles"
import { fmtDateShort } from "@/lib/utils/food-share"
import { formatKg } from "@/lib/utils/format"

export function ProfileImpact({ userId }: { userId: string }) {
  const { t, dateLocale } = useLocale()
  const { dataVersion } = useFoodShare()
  const [impact, setImpact] = useState<UserImpact | null>(null)
  const [badges, setBadges] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([fetchUserImpact(userId), fetchBadges(userId)])
      .then(([i, b]) => {
        if (cancelled) return
        setImpact(i)
        setBadges(b)
      })
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : String(e)))
    return () => {
      cancelled = true
    }
  }, [userId, dataVersion])

  return (
    <div className="grid lg:grid-cols-2 gap-4 mb-8">
      <section className="glass rounded-2xl p-5" aria-labelledby="impact-title">
        <h2 id="impact-title" className="text-lg font-bold mb-4">{t("impact.title")}</h2>
        {error ? (
          <p className="text-sm text-destructive" role="alert">{error}</p>
        ) : !impact ? (
          <div className="h-24 rounded-xl bg-muted/40 animate-pulse" aria-busy="true" />
        ) : (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <ImpactBox
                title={t("impact.given")}
                count={t("impact.donations", { count: impact.donations })}
                kg={impact.kgGiven}
                co2={impact.co2eGiven}
              />
              <ImpactBox
                title={t("impact.received")}
                count={t("impact.pickups", { count: impact.pickups })}
                kg={impact.kgReceived}
                co2={impact.co2eReceived}
              />
            </div>
            <p className="flex items-center gap-2">
              <Star className="w-4 h-4 text-amber-500" />
              {t("impact.rating")}:{" "}
              <strong>
                {impact.ratingAvg != null ? `${impact.ratingAvg.toFixed(1)} / 5 (${impact.ratingCount})` : t("impact.noRating")}
              </strong>
            </p>
            <details className="text-muted-foreground">
              <summary className="cursor-pointer text-foreground font-medium">{t("impact.scoreTitle")}</summary>
              <p className="mt-2">{t("impact.scoreRules")}</p>
            </details>
          </div>
        )}
      </section>

      <section className="glass rounded-2xl p-5" aria-labelledby="badges-title">
        <h2 id="badges-title" className="text-lg font-bold">{t("badges.title")}</h2>
        <p className="text-xs text-muted-foreground mb-4">{t("badges.subtitle")}</p>
        <ul className="space-y-2">
          {BADGES.map((b) => {
            const earned = badges[b.key]
            return (
              <li
                key={b.key}
                className={`flex items-start gap-3 rounded-xl border px-3 py-2 ${
                  earned ? "border-primary/30 bg-primary/5" : "border-border opacity-60"
                }`}
              >
                <span className={`text-2xl ${earned ? "" : "grayscale"}`} aria-hidden>{b.icon}</span>
                <span className="flex-1 min-w-0">
                  <span className="font-semibold text-sm block">{t(`badges.${b.key}`)}</span>
                  <span className="text-xs text-muted-foreground block">{t(`badges.${b.key}_desc`)}</span>
                </span>
                <span className="text-[11px] text-muted-foreground shrink-0 mt-0.5">
                  {earned ? t("badges.earned", { date: fmtDateShort(earned.slice(0, 10), dateLocale) }) : `🔒 ${t("badges.locked")}`}
                </span>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}

function ImpactBox({ title, count, kg, co2 }: { title: string; count: string; kg: number; co2: number }) {
  return (
    <div className="rounded-xl border border-border bg-background/60 p-3 space-y-1">
      <p className="text-xs font-semibold text-muted-foreground">{title}</p>
      <p className="font-medium">{count}</p>
      <p className="flex items-center gap-1.5 text-xs"><Scale className="w-3.5 h-3.5 text-primary" />{formatKg(kg)} kg</p>
      <p className="flex items-center gap-1.5 text-xs"><Leaf className="w-3.5 h-3.5 text-secondary" />{formatKg(co2)} kg CO₂e</p>
    </div>
  )
}
