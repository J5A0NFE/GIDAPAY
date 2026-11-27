"use client"

import type { ListingStatus, ReservationStatus } from "@/lib/types/food-share"
import { useLocale } from "@/contexts/locale-context"

/**
 * İlan ve rezervasyon durumları için tek tip rozet. Renkler tema
 * değişkenlerinden gelir; açık/koyu temada aynı anlamı taşır.
 */
const LISTING_STYLE: Record<ListingStatus, string> = {
  available: "bg-secondary/90 text-secondary-foreground",
  reserved: "bg-amber-500/90 text-white",
  delivered: "bg-primary/90 text-primary-foreground",
  cancelled: "bg-muted text-muted-foreground",
  expired: "bg-destructive/80 text-white",
}

const RESERVATION_STYLE: Record<ReservationStatus, string> = {
  pending: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30",
  confirmed: "bg-secondary/15 text-secondary border border-secondary/30",
  cancelled: "bg-muted text-muted-foreground border border-border",
  completed: "bg-primary/15 text-primary border border-primary/30",
}

export function ListingStatusBadge({ status, className = "" }: { status: ListingStatus; className?: string }) {
  const { t } = useLocale()
  return (
    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${LISTING_STYLE[status]} ${className}`}>
      {t(`status.${status}`)}
    </span>
  )
}

export function ReservationStatusBadge({ status }: { status: ReservationStatus }) {
  const { t } = useLocale()
  return (
    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${RESERVATION_STYLE[status]}`}>
      {t(`resStatus.${status}`)}
    </span>
  )
}
