import type { Listing } from "@/lib/types/food-share"

export function todayStr(): string {
  return new Date().toISOString().slice(0, 10)
}

export function daysLeft(expiryDate: string): number {
  return Math.round(
    (new Date(expiryDate).getTime() - new Date(todayStr()).getTime()) / 86400000
  )
}

export function fmtDateShort(isoDate: string, locale: string): string {
  if (!isoDate) return "—"
  return new Date(isoDate + "T00:00:00").toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
  })
}

export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLon = ((lon2 - lon1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

const EMOJI: Record<string, string> = {
  "Fruits & Vegetables": "🥬",
  "Bread & Bakery": "🍞",
  "Dairy Products": "🥛",
  "Canned & Dry": "🥫",
}

export function categoryEmoji(category: string): string {
  return EMOJI[category] ?? "🍱"
}

export function newListingId(): string {
  return "fs_" + Date.now() + "_" + Math.random().toString(36).slice(2, 9)
}

export function formatDistanceKm(km: number): string {
  if (km < 1) return `${(km * 1000).toFixed(0)}m`
  return `${km.toFixed(1)}km`
}

/** "2 kg", "3 adet" gibi miktar metni. Birim etiketi çeviriden gelir. */
export function formatQuantity(
  quantity: number | null,
  unitLabel: string | null
): string | null {
  if (quantity == null) return null
  const q = Number.isInteger(quantity) ? String(quantity) : quantity.toFixed(1)
  return unitLabel ? `${q} ${unitLabel}` : q
}
