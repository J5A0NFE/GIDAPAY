/**
 * Gıda kaynaklı CO₂ tahmini (kg CO₂e / kg gıda).
 * Kaynaklar: Agribalyse/WRI benzeri ortalama üretim aşaması yoğunlukları;
 * paylaşılan gıdanın çöpe gitmesi engellendiğinde bu kadar emisyon tasarrufu sayılır.
 * Taşıma (freight) dahil değildir — yalnızca gıda.
 */

import type { FoodCategory } from "@/lib/types/food-share"

/** kg CO₂e per kg of food (production-phase intensity, rounded for UI). */
export const FOOD_CO2_KG_PER_KG: Record<FoodCategory | string, number> = {
  "Fruits & Vegetables": 0.8,
  "Bread & Bakery": 1.2,
  "Dairy Products": 2.8,
  "Canned & Dry": 1.0,
  Other: 1.5,
}

const DEFAULT_FACTOR = 1.2

export function getFoodCo2FactorPerKg(category: string): number {
  return FOOD_CO2_KG_PER_KG[category] ?? DEFAULT_FACTOR
}

/** Total kg CO₂e saved for a given amount of food. */
export function calculateFoodCo2Kg(category: string, weightKg: number): number {
  const w = Math.max(0.1, Math.min(500, weightKg))
  const factor = getFoodCo2FactorPerKg(category)
  return Math.round(factor * w * 100) / 100
}

export function formatCo2Kg(value: number): string {
  if (value >= 100) return value.toFixed(0)
  if (value >= 10) return value.toFixed(1)
  return value.toFixed(2)
}
