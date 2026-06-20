"use client"

import { motion } from "framer-motion"
import { Button } from "@/components/ui/button"
import { useAuthContext } from "@/contexts/auth-context"
import { useLocale } from "@/contexts/locale-context"
import { useFoodShare } from "@/contexts/food-share-context"
import { ACCENT_COLOR_KEY } from "@/lib/constants/food-share"
import { fetchTopUsers } from "@/lib/api/profiles"
import { useEffect, useMemo, useState } from "react"

const ACCENT_PRESETS = [
  "#16a34a",
  "#0d9488",
  "#2563eb",
  "#7c3aed",
  "#db2777",
  "#ea580c",
]

function greetingKey(locale: string): string {
  const h = new Date().getHours()
  if (h < 12) return locale === "tr" ? "userPanel.goodMorning" : "userPanel.goodMorning"
  if (h < 18) return "userPanel.goodAfternoon"
  return "userPanel.goodEvening"
}

export function UserPanel({ onOpenAuth }: { onOpenAuth: () => void }) {
  const { user, profile } = useAuthContext()
  const { t, locale } = useLocale()
  const { setFilters } = useFoodShare()
  const [top, setTop] = useState<{ username: string; score: number }[]>([])
  const [accent, setAccent] = useState("#16a34a")

  useEffect(() => {
    fetchTopUsers(5).then(setTop)
  }, [user, profile?.score])

  useEffect(() => {
    const stored = localStorage.getItem(ACCENT_COLOR_KEY)
    if (stored) setAccent(stored)
  }, [])

  const applyAccent = (color: string) => {
    setAccent(color)
    localStorage.setItem(ACCENT_COLOR_KEY, color)
    document.documentElement.style.setProperty("--primary", color)
  }

  const greet = useMemo(() => t(greetingKey(locale)), [t, locale])

  return (
    <section className="py-8 border-y border-border bg-gradient-to-b from-background to-muted/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-6 flex-wrap">
            {user && profile ? (
              <>
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl font-bold text-white shadow-lg"
                  style={{ backgroundColor: accent }}
                >
                  {(profile.username || "?")[0].toUpperCase()}
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{greet}</p>
                  <h3 className="font-bold text-xl">{profile.username}</h3>
                  <p className="text-sm text-muted-foreground">{t("userPanel.member")}</p>
                </div>
                <div
                  className="text-center px-5 py-3 rounded-2xl text-white font-bold shadow-md"
                  style={{ backgroundColor: accent }}
                >
                  <span className="block text-3xl leading-none">{profile.score ?? 0}</span>
                  <span className="text-xs font-normal uppercase tracking-wider opacity-90">
                    {t("userPanel.points")}
                  </span>
                </div>
              </>
            ) : (
              <>
                <p className="text-muted-foreground">{t("userPanel.signInPrompt")}</p>
                <Button onClick={onOpenAuth}>{t("userPanel.signIn")}</Button>
              </>
            )}
          </div>

          <div className="flex flex-wrap gap-3 items-center">
            {user && profile && (
              <>
                <Button variant="outline" size="sm" onClick={onOpenAuth}>
                  {t("userPanel.editProfile")}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setFilters((f) => ({ ...f, scope: f.scope === "mine" ? "" : "mine" }))
                  }
                >
                  {t("userPanel.myListings")}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setFilters((f) => ({
                      ...f,
                      scope: f.scope === "reserved_by_me" ? "" : "reserved_by_me",
                    }))
                  }
                >
                  {t("userPanel.myReservations")}
                </Button>
              </>
            )}
            <div className="flex flex-wrap gap-2">
              {top.map((u, i) => (
                <motion.span
                  key={u.username}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.05 }}
                  className="text-xs px-2.5 py-1 rounded-lg bg-background border border-border font-medium"
                >
                  {["🥇", "🥈", "🥉", "4️⃣", "5️⃣"][i]} {u.username} — {u.score}p
                </motion.span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
