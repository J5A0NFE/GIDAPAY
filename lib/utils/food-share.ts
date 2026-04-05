import { CO2_BY_CATEGORY } from "@/lib/constants/food-share"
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

export function getCo2ForCategory(category: string): number {
  return CO2_BY_CATEGORY[category] ?? 0.5
}

export function co2TotalForListings(items: Listing[]): string {
  const sum = items.reduce((s, p) => s + getCo2ForCategory(p.category), 0)
  return sum.toFixed(1)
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
