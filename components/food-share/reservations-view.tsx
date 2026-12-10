"use client"

import { useEffect, useMemo, useState } from "react"
import { fetchMyGivenRatings } from "@/lib/api/reservations"
import { AlertCircle, CalendarCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useAuthContext } from "@/contexts/auth-context"
import { useLocale } from "@/contexts/locale-context"
import { useMyReservations } from "@/hooks/use-my-reservations"
import type { Reservation } from "@/lib/types/food-share"
import { useRouter } from "next/navigation"
import { chatHref } from "@/lib/utils/chat-link"
import { ReservationCard } from "./reservation-card"
import { SignInRequired } from "./sign-in-required"

type Tab = "incoming" | "outgoing"

/**
 * Rezervasyonlarım sayfası.
 *  - "İlanlarıma gelen talepler": kullanıcının ilan sahibi olduğu rezervasyonlar
 *  - "Taleplerim": kullanıcının alıcı olduğu rezervasyonlar
 * Aktif (beklemede/onaylı) kayıtlar üstte, geçmiş kayıtlar altta listelenir.
 */
export function ReservationsView() {
  const { user, profile, loading: authLoading } = useAuthContext()
  const { t } = useLocale()
  const { reservations, loading, error, reload, userId } = useMyReservations()
  const [tab, setTab] = useState<Tab>("incoming")
  const router = useRouter()
  // Kullanıcının verdiği değerlendirmeler (rezervasyon kimliği → puan); kartta form yerine sonuç gösterilir.
  const [myRatings, setMyRatings] = useState<Record<string, number>>({})
  useEffect(() => {
    if (!userId) return
    fetchMyGivenRatings(userId).then(setMyRatings).catch((e) => console.error("fetchMyGivenRatings", e))
  }, [userId])
  // Rezervasyonun karşı tarafıyla, o ilan hakkındaki sohbeti açar.
  const openChat = (r: Reservation) =>
    router.push(chatHref(r.listingId, r.ownerId === userId ? r.requesterId : r.ownerId))

  // Rol ve aktiflik durumuna göre gruplama tek geçişte yapılır.
  const grouped = useMemo(() => {
    const mine = reservations.filter((r) =>
      tab === "incoming" ? r.ownerId === userId : r.requesterId === userId
    )
    const isActive = (r: Reservation) => r.status === "pending" || r.status === "confirmed"
    return { active: mine.filter(isActive), past: mine.filter((r) => !isActive(r)) }
  }, [reservations, tab, userId])

  const counts = useMemo(
    () => ({
      incoming: reservations.filter((r) => r.ownerId === userId && (r.status === "pending" || r.status === "confirmed")).length,
      outgoing: reservations.filter((r) => r.requesterId === userId && (r.status === "pending" || r.status === "confirmed")).length,
    }),
    [reservations, userId]
  )

  if (authLoading) return <PageFrame><p className="text-muted-foreground">{t("common.loading")}</p></PageFrame>
  if (!user || !userId) return <PageFrame><SignInRequired /></PageFrame>

  const list = [...grouped.active, ...grouped.past]

  return (
    <PageFrame>
      <div className="flex gap-2 mb-6 flex-wrap" role="tablist">
        {(["incoming", "outgoing"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
              tab === k ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"
            }`}
          >
            {k === "incoming" ? t("reservations.tabIncoming") : t("reservations.tabOutgoing")}
            {counts[k] > 0 && (
              <span className="ml-2 px-1.5 py-0.5 rounded-full bg-background/30 text-xs">{counts[k]}</span>
            )}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-4" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-muted/40 animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="text-center py-12 space-y-3" role="alert">
          <AlertCircle className="w-8 h-8 text-destructive mx-auto" />
          <p className="text-sm text-muted-foreground">{error}</p>
          <Button variant="outline" onClick={() => void reload()}>{t("common.retry")}</Button>
        </div>
      ) : list.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <CalendarCheck className="w-10 h-10 mx-auto mb-3 opacity-50" />
          <p>{t("reservations.empty")}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {list.map((r) => (
            <ReservationCard
              key={r.id}
              reservation={r}
              userId={userId}
              myRating={myRatings[r.id]}
              onRated={(id, n) => setMyRatings((m) => ({ ...m, [id]: n }))}
              onMessage={openChat}
            />
          ))}
        </div>
      )}


    </PageFrame>
  )
}

function PageFrame({ children }: { children: React.ReactNode }) {
  const { t } = useLocale()
  return (
    <section className="pt-28 pb-16 lg:pt-32">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl lg:text-4xl font-bold mb-2">{t("reservations.title")}</h1>
        <p className="text-muted-foreground mb-8">{t("reservations.subtitle")}</p>
        {children}
      </div>
    </section>
  )
}
