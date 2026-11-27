import { calculateFoodCo2Kg, formatCo2Kg, getFoodCo2FactorPerKg } from "@/lib/emissions/food-co2"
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

/** Display CO₂ for a listing (uses stored carbon_value from DB). */
export function getListingCo2Kg(listing: Listing): number {
  if (listing.carbonValue > 0) return listing.carbonValue
  return calculateFoodCo2Kg(listing.category, 1)
}

export function getCo2ForCategory(category: string, weightKg = 1): number {
  return calculateFoodCo2Kg(category, weightKg)
}

export function co2TotalForListings(items: Listing[]): string {
  const sum = items.reduce((s, p) => s + getListingCo2Kg(p), 0)
  return formatCo2Kg(sum)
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

/**
 * Düzenleme formu için ağırlık tahmini. Ağırlık ayrıca saklanmadığından
 * kayıtlı CO₂ değerinden geri hesaplanır (CO₂ = katsayı × kg).
 */
export function estimateWeightKg(listing: Pick<Listing, "carbonValue" | "category">): number {
  const factor = getFoodCo2FactorPerKg(listing.category)
  if (!listing.carbonValue || factor <= 0) return 1
  return Math.round((listing.carbonValue / factor) * 10) / 10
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
