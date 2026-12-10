"use client"

/**
 * Ana sayfa "Toplumsal etki" bölümü.
 * Bütün rakamlar get_public_stats'tan gelir ve YALNIZCA tamamlanmış işlemlerin,
 * tamamlandıkları anda kaydedilen değerlerinden hesaplanır (uydurma / sabit sayı yok).
 * "CO₂e nasıl hesaplanıyor?" kısmı yöntemi, kaynağı ve katsayı tablosunu gösterir.
 */
import { Building2, CheckCircle2, Coins, Leaf, Scale, Trophy } from "lucide-react"
import { useFoodShare } from "@/contexts/food-share-context"
import { useLocale } from "@/contexts/locale-context"
import { CO2_SOURCE_URL, FOOD_TYPES, type FoodType } from "@/lib/emissions/food-co2"
import { formatKg, formatTry } from "@/lib/utils/format"

export function ImpactStats() {
  const { impact, statsLoaded } = useFoodShare()
  const { t, categoryLabel } = useLocale()

  const cards = [
    { icon: Scale, value: `${formatKg(impact.rescuedKg)} ${t("stats.kgUnit")}`, label: t("stats.rescuedKg") },
    { icon: Leaf, value: `${formatKg(impact.co2eKg)} ${t("stats.co2Unit")}`, label: t("stats.co2") },
    { icon: CheckCircle2, value: String(impact.completedCount), label: t("stats.completed") },
    { icon: Building2, value: String(impact.businessCount), label: t("stats.businesses"), note: t("stats.businessNote") },
    {
      icon: Coins,
      value: formatTry(impact.valueTry),
      label: t("stats.value"),
      note: impact.valueCount ? t("stats.valueNote", { count: impact.valueCount }) : t("stats.valueNone"),
    },
  ]

  return (
    <section id="stats" className="py-16 lg:py-20 scroll-mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10">
          <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-sm font-medium text-primary mb-4">
            <Leaf className="w-4 h-4" />
            {t("stats.badge")}
          </span>
          <h2 className="text-3xl lg:text-4xl font-bold">{t("stats.title")}</h2>
          <p className="text-muted-foreground mt-2 max-w-2xl mx-auto">{t("stats.subtitle")}</p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4" aria-busy={!statsLoaded}>
          {cards.map((c) => (
            <div key={c.label} className="glass rounded-2xl p-5">
              <c.icon className="w-5 h-5 text-primary mb-3" />
              <p className={`text-2xl font-bold ${statsLoaded ? "" : "text-muted-foreground animate-pulse"}`}>{c.value}</p>
              <p className="text-sm font-medium mt-1">{c.label}</p>
              {c.note && <p className="text-xs text-muted-foreground mt-1">{c.note}</p>}
            </div>
          ))}
        </div>

        <div className="grid lg:grid-cols-[2fr_1fr] gap-4 mt-6">
          <details className="glass rounded-2xl p-5 group">
            <summary className="cursor-pointer font-semibold list-none flex items-center justify-between">
              {t("stats.methodTitle")}
              <span className="text-muted-foreground group-open:rotate-180 transition-transform">▾</span>
            </summary>
            <div className="mt-3 space-y-3 text-sm text-muted-foreground">
              <p>{t("stats.methodBody")}</p>
              <p>{t("stats.methodAssumptions")}</p>
              <p>
                <a href={CO2_SOURCE_URL} target="_blank" rel="noopener noreferrer" className="text-primary underline">
                  {t("stats.methodSource")}
                </a>
              </p>
              <details>
                <summary className="cursor-pointer text-foreground font-medium">{t("stats.methodTable")}</summary>
                <table className="mt-2 w-full text-xs">
                  <tbody>
                    {(Object.keys(FOOD_TYPES) as FoodType[]).map((k) => (
                      <tr key={k} className="border-b border-border/60">
                        <td className="py-1 pr-2">{t(`foodTypes.${k}`)}</td>
                        <td className="py-1 pr-2 text-muted-foreground">{categoryLabel(FOOD_TYPES[k].category)}</td>
                        <td className="py-1 text-right tabular-nums">
                          {FOOD_TYPES[k].kgCo2ePerKg == null ? "—" : `${FOOD_TYPES[k].kgCo2ePerKg} kg CO₂e/kg`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </div>
          </details>

          <div className="glass rounded-2xl p-5">
            <p className="font-semibold flex items-center gap-2 mb-3">
              <Trophy className="w-4 h-4 text-primary" />
              {t("stats.leaderboard")}
            </p>
            {impact.topUsers.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("stats.noLeaders")}</p>
            ) : (
              <ol className="space-y-1.5 text-sm">
                {impact.topUsers.map((u, i) => (
                  <li key={u.username} className="flex justify-between gap-2">
                    <span className="truncate">
                      <span className="text-muted-foreground mr-2">{i + 1}.</span>
                      {u.username}
                    </span>
                    <span className="font-semibold tabular-nums">
                      {u.score} {t("stats.points")}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
