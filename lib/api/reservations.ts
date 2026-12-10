/**
 * Rezervasyon işlemleri.
 *
 * İstemci `reservations` tablosuna DOĞRUDAN yazamaz (RLS'te insert/update
 * politikası yoktur). Bütün değişiklikler veritabanındaki RPC fonksiyonlarıyla
 * yapılır; böylece "müsait mi?" kontrolü ile kaydın oluşturulması tek bir
 * atomik işlemde gerçekleşir ve aynı ilan iki kişiye verilemez.
 *
 * Akış:
 *   reserve_listing      → pending   (ilan: reserved)
 *   confirm_reservation  → confirmed (yalnızca ilan sahibi)
 *   confirm_handover     → her taraf kendi onayını verir; ikisi de verince
 *                          completed (ilan: delivered)
 *   cancel_reservation   → cancelled (ilan tekrar available)
 */
import { supabase } from "@/lib/supabase"
import type { QuantityUnit, Reservation, ReservationStatus, ListingStatus } from "@/lib/types/food-share"

interface ReservationRow {
  id: string
  listing_id: string
  requester_id: string
  owner_id: string
  status: ReservationStatus
  note: string | null
  owner_confirmed_at: string | null
  requester_confirmed_at: string | null
  cancelled_by: string | null
  created_at: string
  updated_at: string
  completed_at: string | null
  weight_kg: number | string | null
  co2e_kg: number | string | null
  value_try: number | string | null
  bulk_request_id: string | null
  listing: {
    id: string
    name: string
    category: string
    city: string
    country: string
    expiry_date: string
    status: ListingStatus
    photo_url: string | null
    quantity: number | string | null
    unit: QuantityUnit | null
  } | null
  requester: { username: string | null } | null
  owner: { username: string | null } | null
}

// İlan ve iki tarafın kullanıcı adı tek sorguda gelir. Aynı tabloya (profiles)
// iki yabancı anahtar olduğu için ilişki adı açıkça belirtilir.
const RESERVATION_SELECT = `
  *,
  listing:listings(id, name, category, city, country, expiry_date, status, photo_url, quantity, unit),
  requester:profiles!reservations_requester_id_fkey(username),
  owner:profiles!reservations_owner_id_fkey(username)
`

function mapReservationRow(r: ReservationRow): Reservation {
  return {
    id: r.id,
    listingId: r.listing_id,
    requesterId: r.requester_id,
    ownerId: r.owner_id,
    status: r.status,
    note: r.note,
    ownerConfirmedAt: r.owner_confirmed_at,
    requesterConfirmedAt: r.requester_confirmed_at,
    cancelledBy: r.cancelled_by,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    completedAt: r.completed_at,
    weightKg: r.weight_kg != null ? Number(r.weight_kg) : null,
    co2eKg: r.co2e_kg != null ? Number(r.co2e_kg) : null,
    valueTry: r.value_try != null ? Number(r.value_try) : null,
    bulkRequestId: r.bulk_request_id,
    requesterUsername: r.requester?.username ?? null,
    ownerUsername: r.owner?.username ?? null,
    listing: r.listing
      ? {
          id: r.listing.id,
          name: r.listing.name,
          category: r.listing.category,
          city: r.listing.city,
          country: r.listing.country,
          expiryDate: r.listing.expiry_date,
          status: r.listing.status,
          photo: r.listing.photo_url,
          quantity: r.listing.quantity != null ? Number(r.listing.quantity) : null,
          unit: r.listing.unit,
        }
      : null,
  }
}

/**
 * Kullanıcının taraf olduğu tüm rezervasyonlar (alıcı veya ilan sahibi olarak).
 * RLS zaten yalnızca tarafların görmesine izin verir; `or` filtresi sorguyu
 * açıkça bu kullanıcıya daraltır.
 */
export async function fetchMyReservations(userId: string): Promise<Reservation[]> {
  const { data, error } = await supabase
    .from("reservations")
    .select(RESERVATION_SELECT)
    .or(`requester_id.eq.${userId},owner_id.eq.${userId}`)
    .order("created_at", { ascending: false })
    .limit(200)
  if (error) throw new Error(error.message)
  return ((data ?? []) as unknown as ReservationRow[]).map(mapReservationRow)
}

/** RPC hatalarını Error'a çevirir; mesaj "GP_..." kodunu içerir. */
async function callRpc(fn: string, args: Record<string, unknown>): Promise<void> {
  const { error } = await supabase.rpc(fn, args)
  if (error) throw new Error(error.message)
}

export function reserveListing(listingId: string, note: string | null) {
  return callRpc("reserve_listing", { p_listing_id: listingId, p_note: note })
}

export function confirmReservation(reservationId: string) {
  return callRpc("confirm_reservation", { p_reservation_id: reservationId })
}

export function cancelReservation(reservationId: string) {
  return callRpc("cancel_reservation", { p_reservation_id: reservationId })
}

export function confirmHandover(reservationId: string) {
  return callRpc("confirm_handover", { p_reservation_id: reservationId })
}

/**
 * Tamamlanmış işlemi değerlendirir (1–5 yıldız). Her taraf işlem başına bir kez.
 * Değerlendirilen kişinin puanı kurallara göre değişir (5★ +3 … 1★ −2).
 */
export function reviewTransaction(reservationId: string, rating: number, comment: string | null) {
  return callRpc("review_transaction", { p_reservation_id: reservationId, p_rating: rating, p_comment: comment })
}

/** Kullanıcının verdiği değerlendirmeler: rezervasyon kimliği → puan. */
export async function fetchMyGivenRatings(userId: string): Promise<Record<string, number>> {
  const { data, error } = await supabase
    .from("transaction_reviews")
    .select("reservation_id, rating")
    .eq("rater_id", userId)
  if (error) throw new Error(error.message)
  return Object.fromEntries((data ?? []).map((r) => [r.reservation_id as string, r.rating as number]))
}

/** Toplu talep sonucu (ilan başına). */
export interface BulkResult {
  listingId: string
  result: "reserved" | "not_available" | "own_listing" | "expired" | "not_found"
  reservationId: string | null
}

/** Birden fazla ilan için tek seferde talep (reserve_listings_bulk RPC, en fazla 20). */
export async function reserveListingsBulk(listingIds: string[], note: string | null): Promise<BulkResult[]> {
  const { data, error } = await supabase.rpc("reserve_listings_bulk", { p_listing_ids: listingIds, p_note: note })
  if (error) throw new Error(error.message)
  return ((data ?? []) as { listing_id: string; result: BulkResult["result"]; reservation_id: string | null }[]).map(
    (r) => ({ listingId: r.listing_id, result: r.result, reservationId: r.reservation_id })
  )
}
