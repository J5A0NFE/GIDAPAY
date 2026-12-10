"use client"

import { useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { CheckCircle2, Circle, Leaf, MessageCircle, Star } from "lucide-react"
import { formatKg } from "@/lib/utils/format"
import { Button } from "@/components/ui/button"
import { useLocale } from "@/contexts/locale-context"
import { useFoodShare } from "@/contexts/food-share-context"
import { useErrorMessage } from "@/hooks/use-error-message"
import {
  cancelReservation,
  confirmHandover,
  confirmReservation,
  reviewTransaction,
} from "@/lib/api/reservations"
import type { Reservation } from "@/lib/types/food-share"
import { categoryEmoji, fmtDateShort, formatQuantity } from "@/lib/utils/food-share"
import { reservationActions, reservationRole } from "@/lib/utils/listing-status"
import { ReservationStatusBadge } from "./status-badge"

/**
 * Tek bir rezervasyonun kartı. Gösterilen butonlar kullanıcının rolüne
 * (ilan sahibi / alıcı) ve rezervasyon durumuna göre belirlenir
 * (bkz. reservationActions). Her buton ilgili RPC'yi çağırır; veritabanı
 * aynı kuralları tekrar kontrol eder.
 */
export function ReservationCard({
  reservation: r,
  userId,
  myRating,
  onRated,
  onMessage,
}: {
  reservation: Reservation
  userId: string
  /** Bu işlem için kullanıcının verdiği puan (verilmediyse undefined). */
  myRating?: number
  onRated: (reservationId: string, rating: number) => void
  onMessage: (r: Reservation) => void
}) {
  const { t, categoryLabel, dateLocale } = useLocale()
  const { refreshListings } = useFoodShare()
  const toMessage = useErrorMessage()
  const [busy, setBusy] = useState(false)

  const role = reservationRole(r, userId)
  const actions = reservationActions(r, userId)
  const otherName = role === "owner" ? r.requesterUsername : r.ownerUsername
  const listing = r.listing

  /** Bir işlemi çalıştırır, sonucu bildirir ve ilgili verileri tazeler. */
  const run = async (fn: () => Promise<void>, successKey: string) => {
    setBusy(true)
    try {
      await fn()
      toast.success(t(successKey))
      // Liste, istatistik ve profil tazelenir; dataVersion artınca
      // rezervasyon listesi de (useMyReservations) kendini yeniden yükler.
      await refreshListings()
    } catch (e) {
      toast.error(toMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const handover = () =>
    run(async () => {
      await confirmHandover(r.id)
    }, (role === "owner" ? r.requesterConfirmedAt : r.ownerConfirmedAt) ? "reservations.toastCompleted" : "reservations.toastHandover")

  return (
    <article className="glass rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row gap-4">
      <div className="w-full sm:w-24 h-24 rounded-xl bg-gradient-to-br from-primary/10 to-secondary/10 flex items-center justify-center text-4xl shrink-0 overflow-hidden">
        {listing?.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={listing.photo} alt={listing.name} className="w-full h-full object-cover" />
        ) : (
          categoryEmoji(listing?.category ?? "")
        )}
      </div>

      <div className="flex-1 min-w-0 space-y-2">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div className="min-w-0">
            {listing ? (
              <Link href={`/ilan/${encodeURIComponent(listing.id)}`} className="font-bold text-lg hover:underline">
                {listing.name}
              </Link>
            ) : (
              <p className="font-bold text-lg text-muted-foreground">{t("reservations.listingDeleted")}</p>
            )}
            <p className="text-sm text-muted-foreground">
              {listing && `${categoryLabel(listing.category)} · ${[listing.city, listing.country].filter(Boolean).join(", ")}`}
              {listing?.quantity != null &&
                ` · ${formatQuantity(listing.quantity, listing.unit ? t(`units.${listing.unit}`) : null)}`}
            </p>
          </div>
          <ReservationStatusBadge status={r.status} />
        </div>

        <p className="text-sm">
          {role === "owner"
            ? t("reservations.from", { name: otherName ?? "?" })
            : t("reservations.owner", { name: otherName ?? "?" })}
          <span className="text-muted-foreground"> · {fmtDateShort(r.createdAt.slice(0, 10), dateLocale)}</span>
        </p>
        {r.note && <p className="text-sm text-muted-foreground italic">{t("reservations.note", { note: r.note })}</p>}

        {r.status === "pending" && role === "requester" && (
          <p className="text-xs text-muted-foreground">{t("reservations.pendingHint")}</p>
        )}

        {/* Teslimat onay durumu: iki tarafın onayı ayrı ayrı gösterilir. */}
        {(r.status === "confirmed" || r.status === "completed") && (
          <div className="text-xs space-y-1">
            <p className="flex items-center gap-1.5">
              {r.ownerConfirmedAt ? <CheckCircle2 className="w-4 h-4 text-primary" /> : <Circle className="w-4 h-4 text-muted-foreground" />}
              {t("reservations.ownerConfirmed")}
            </p>
            <p className="flex items-center gap-1.5">
              {r.requesterConfirmedAt ? <CheckCircle2 className="w-4 h-4 text-primary" /> : <Circle className="w-4 h-4 text-muted-foreground" />}
              {t("reservations.requesterConfirmed")}
            </p>
            {r.status === "confirmed" && (
              <p className="text-muted-foreground">
                {actions.waitingForOther ? t("reservations.waitingOther") : t("reservations.handoverHint")}
              </p>
            )}
          </div>
        )}

        {r.status === "completed" && r.weightKg != null && (
          <p className="text-xs text-muted-foreground flex items-center gap-1.5">
            <Leaf className="w-3.5 h-3.5 text-secondary" />
            {formatKg(r.weightKg)} kg · {formatKg(r.co2eKg ?? 0)} kg CO₂e
          </p>
        )}

        {r.status === "completed" && (
          myRating ? (
            <p className="text-xs text-muted-foreground">{t("rate.done", { stars: "★".repeat(myRating) })}</p>
          ) : (
            <RateForm reservationId={r.id} onRated={(n) => onRated(r.id, n)} />
          )
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          {actions.canApprove && (
            <Button size="sm" disabled={busy} onClick={() => void run(() => confirmReservation(r.id), "reservations.toastApproved")}>
              {t("reservations.approve")}
            </Button>
          )}
          {actions.canConfirmHandover && (
            <Button size="sm" disabled={busy} onClick={() => void handover()}>
              {role === "owner" ? t("reservations.confirmGiven") : t("reservations.confirmReceived")}
            </Button>
          )}
          {(r.status === "pending" || r.status === "confirmed") && listing && (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => onMessage(r)}>
              <MessageCircle className="w-4 h-4 mr-1" />
              {t("reservations.message")}
            </Button>
          )}
          {actions.canCancel && (
            <Button
              size="sm"
              variant="outline"
              className="border-destructive/40 text-destructive hover:bg-destructive/10"
              disabled={busy}
              onClick={() => {
                if (!confirm(t("reservations.cancelConfirm"))) return
                void run(() => cancelReservation(r.id), "reservations.toastCancelled")
              }}
            >
              {role === "owner" && r.status === "pending" ? t("reservations.reject") : t("reservations.cancel")}
            </Button>
          )}
        </div>
      </div>
    </article>
  )
}

/** Tamamlanmış işlem için 1–5 yıldız ve isteğe bağlı yorum. */
function RateForm({ reservationId, onRated }: { reservationId: string; onRated: (rating: number) => void }) {
  const { t } = useLocale()
  const { refreshListings } = useFoodShare()
  const toMessage = useErrorMessage()
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState("")
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (!rating) {
      toast.message(t("rate.pick"))
      return
    }
    setBusy(true)
    try {
      await reviewTransaction(reservationId, rating, comment.trim() || null)
      toast.success(t("rate.thanks"))
      onRated(rating)
      await refreshListings()
    } catch (e) {
      toast.error(toMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="rounded-xl border border-border p-3 space-y-2">
      <p className="text-xs font-semibold">{t("rate.title")}</p>
      <div className="flex gap-1" role="radiogroup" aria-label={t("rate.title")}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n}`}
            onClick={() => setRating(n)}
            className="p-0.5"
          >
            <Star className={`w-6 h-6 ${n <= rating ? "fill-amber-400 text-amber-400" : "text-muted-foreground"}`} />
          </button>
        ))}
      </div>
      <input
        value={comment}
        maxLength={500}
        onChange={(e) => setComment(e.target.value)}
        placeholder={t("rate.comment")}
        aria-label={t("rate.comment")}
        className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm"
      />
      <Button size="sm" disabled={busy} onClick={() => void submit()}>
        {busy ? t("common.saving") : t("rate.submit")}
      </Button>
    </div>
  )
}
