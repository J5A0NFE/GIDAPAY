/**
 * İlan ve rezervasyon durum kuralları (saf fonksiyonlar, test edilebilir).
 *
 * ÖNEMLİ: Buradaki kurallar yalnızca ARAYÜZDE hangi butonun gösterileceğine
 * karar vermek içindir. Asıl yetki ve geçiş kontrolü veritabanında yapılır
 * (bkz. supabase/migrations/004_core_flow.sql → listings_guard ve RPC'ler).
 * İkisi birbiriyle aynı kuralları uygulayacak şekilde tutulmalıdır.
 */
import type { Listing, ListingStatus, Reservation } from "@/lib/types/food-share"
import { todayStr } from "@/lib/utils/food-share"

/**
 * Ekranda gösterilecek durum. Veritabanında "available" olarak kalmış ama
 * tarihi geçmiş bir ilan, kullanıcıya "Süresi doldu" olarak gösterilir.
 */
export function effectiveListingStatus(
  listing: Pick<Listing, "status" | "expiryDate">,
  today: string = todayStr()
): ListingStatus {
  if (listing.status === "available" && listing.expiryDate < today) return "expired"
  return listing.status
}

/**
 * İlan sahibinin istemciden yapabileceği durum geçişleri.
 * (reserved / delivered geçişleri yalnızca rezervasyon RPC'leriyle olur.)
 */
export function canOwnerChangeStatus(
  from: ListingStatus,
  to: ListingStatus,
  expiryDate: string,
  today: string = todayStr()
): boolean {
  if (from === "available" && to === "cancelled") return true
  if ((from === "cancelled" || from === "expired") && to === "available") {
    return expiryDate >= today
  }
  return false
}

/** Rezerve veya teslim edilmiş ilan düzenlenemez / silinemez. */
export function isListingLocked(status: ListingStatus): boolean {
  return status === "reserved" || status === "delivered"
}

/** Kullanıcı bu ilanı rezerve edebilir mi? */
export function canReserve(
  listing: Pick<Listing, "status" | "expiryDate" | "ownerId">,
  userId: string | null,
  today: string = todayStr()
): boolean {
  if (!userId || listing.ownerId === userId) return false
  return effectiveListingStatus(listing, today) === "available"
}

export type ReservationRole = "owner" | "requester"

/** Bir rezervasyonda giriş yapan kullanıcının rolü (taraf değilse null). */
export function reservationRole(
  r: Pick<Reservation, "ownerId" | "requesterId">,
  userId: string | null
): ReservationRole | null {
  if (!userId) return null
  if (r.ownerId === userId) return "owner"
  if (r.requesterId === userId) return "requester"
  return null
}

/** Rezervasyon kartında hangi işlemlerin gösterileceği. */
export interface ReservationActions {
  canApprove: boolean
  canCancel: boolean
  canConfirmHandover: boolean
  /** Bu kullanıcı teslimatı zaten onayladı, karşı taraf bekleniyor. */
  waitingForOther: boolean
}

export function reservationActions(
  r: Pick<Reservation, "status" | "ownerId" | "requesterId" | "ownerConfirmedAt" | "requesterConfirmedAt">,
  userId: string | null
): ReservationActions {
  const role = reservationRole(r, userId)
  const none = { canApprove: false, canCancel: false, canConfirmHandover: false, waitingForOther: false }
  if (!role) return none

  const active = r.status === "pending" || r.status === "confirmed"
  // Teslimat onayı başladıysa iptal yok (veritabanı: GP_HANDOVER_STARTED).
  const handoverStarted = !!r.ownerConfirmedAt || !!r.requesterConfirmedAt
  const myConfirmation = role === "owner" ? r.ownerConfirmedAt : r.requesterConfirmedAt
  return {
    canApprove: role === "owner" && r.status === "pending",
    canCancel: active && !handoverStarted,
    canConfirmHandover: r.status === "confirmed" && !myConfirmation,
    waitingForOther: r.status === "confirmed" && !!myConfirmation,
  }
}

/**
 * Veritabanı fonksiyonlarının döndürdüğü "GP_..." hata kodunu çeviri
 * anahtarına dönüştürür. Bilinmeyen hatalarda null döner; çağıran taraf
 * orijinal mesajı gösterir (hata sessizce yutulmaz).
 */
const ERROR_KEYS: Record<string, string> = {
  GP_AUTH_REQUIRED: "errors.authRequired",
  GP_NOT_FOUND: "errors.notFound",
  GP_OWN_LISTING: "errors.ownListing",
  GP_EXPIRED: "errors.expired",
  GP_NOT_AVAILABLE: "errors.notAvailable",
  GP_FORBIDDEN: "errors.forbidden",
  GP_FORBIDDEN_FIELD: "errors.forbidden",
  GP_LISTING_LOCKED: "errors.listingLocked",
  GP_INVALID_STATUS_TRANSITION: "errors.invalidTransition",
  GP_INVALID_LOCATION: "errors.invalidLocation",
  GP_HANDOVER_STARTED: "errors.handoverStarted",
  GP_NOT_COMPLETED: "errors.notCompleted",
  GP_ALREADY_REVIEWED: "errors.alreadyReviewed",
  GP_INVALID_RATING: "errors.invalidRating",
  GP_TOO_MANY: "errors.tooMany",
  GP_EMPTY_REQUEST: "errors.emptyRequest",
  GP_CHARITY_ONLY: "errors.charityOnly",
}

export function errorKeyFromMessage(message: string | null | undefined): string | null {
  if (!message) return null
  const code = message.match(/GP_[A-Z_]+/)?.[0]
  if (code && ERROR_KEYS[code]) return ERROR_KEYS[code]
  // Benzersiz indeks ihlali = aynı ilan için zaten aktif rezervasyon var.
  if (message.includes("uniq_active_reservation_per_listing")) return "errors.notAvailable"
  if (message.includes("row-level security")) return "errors.forbidden"
  return null
}
