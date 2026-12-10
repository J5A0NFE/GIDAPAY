/**
 * Gıda kurtarmanın önlediği tahmini sera gazı emisyonu (kg CO₂e).
 *
 * YÖNTEM
 *   önlenen emisyon (kg CO₂e) = kurtarılan gıda (kg) × gıdanın emisyon katsayısı (kg CO₂e / kg)
 *
 * KAYNAK
 *   Poore, J. & Nemecek, T. (2018). Reducing food's environmental impacts through
 *   producers and consumers. Science 360(6392), 987–992.
 *   Değerler: Our World in Data, "Greenhouse gas emissions per kilogram of food
 *   product" (küresel ortalama, tedarik zinciri boyunca, arazi kullanımı değişimi dahil):
 *   https://ourworldindata.org/grapher/ghg-per-kg-poore
 *   Carbon in Context (carbonincontext.org) gıdalar için aynı veri kaynağını kullanır.
 *
 * VARSAYIMLAR
 *   - Kurtarılan gıda yeniden üretilmek zorunda kalmayan gıda kabul edilir.
 *   - Çöp sahasındaki metan etkisi EKLENMEZ (muhafazakâr tahmin).
 *   - Değerler küresel ortalamadır; Türkiye'ye özgü kapsamlı bir gıda emisyon veri seti yoktur.
 *   - Sığır eti için Türkiye'de yaygın süt/kombine sürü değeri varsayılan önerilir.
 *   - Kaynakta karşılığı olmayan türler (karışık / hazır yemek) CO₂ toplamına katılmaz.
 *   - Sıvılarda 1 L ≈ 1 kg kabul edilir.
 *
 * ÖNEMLİ: Bu tablo, veritabanındaki public.emission_factors tablosuyla AYNI
 * olmalıdır (supabase/migrations/005_...sql). tests/food-co2.test.ts ikisini karşılaştırır.
 * Kesin hesap sunucuda yapılır; buradaki değerler yalnızca formdaki önizleme içindir.
 */
import type { FoodCategory } from "@/lib/types/food-share"

export const CO2_METHOD_VERSION = "poore-nemecek-2018-owid-v1"
export const CO2_SOURCE_URL = "https://ourworldindata.org/grapher/ghg-per-kg-poore"

export interface FoodTypeFactor {
  category: FoodCategory
  /** kg CO₂e / kg; null = kaynakta karşılığı yok, hesaba katılmaz. */
  kgCo2ePerKg: number | null
  /** Kaynaktaki ürün adı. */
  source: string | null
}

export const FOOD_TYPES = {
  tomatoes: { category: "Fruits & Vegetables", kgCo2ePerKg: 2.09, source: "Tomatoes" },
  onions_leeks: { category: "Fruits & Vegetables", kgCo2ePerKg: 0.5, source: "Onions & Leeks" },
  root_vegetables: { category: "Fruits & Vegetables", kgCo2ePerKg: 0.43, source: "Root Vegetables" },
  potatoes: { category: "Fruits & Vegetables", kgCo2ePerKg: 0.46, source: "Potatoes" },
  brassicas: { category: "Fruits & Vegetables", kgCo2ePerKg: 0.51, source: "Brassicas" },
  other_vegetables: { category: "Fruits & Vegetables", kgCo2ePerKg: 0.53, source: "Other Vegetables" },
  citrus: { category: "Fruits & Vegetables", kgCo2ePerKg: 0.39, source: "Citrus Fruit" },
  bananas: { category: "Fruits & Vegetables", kgCo2ePerKg: 0.86, source: "Bananas" },
  apples: { category: "Fruits & Vegetables", kgCo2ePerKg: 0.43, source: "Apples" },
  berries_grapes: { category: "Fruits & Vegetables", kgCo2ePerKg: 1.53, source: "Berries & Grapes" },
  other_fruit: { category: "Fruits & Vegetables", kgCo2ePerKg: 1.05, source: "Other Fruit" },
  bread_wheat: { category: "Bread & Bakery", kgCo2ePerKg: 1.57, source: "Wheat & Rye (Bread)" },
  milk: { category: "Dairy Products", kgCo2ePerKg: 3.15, source: "Milk" },
  cheese: { category: "Dairy Products", kgCo2ePerKg: 23.88, source: "Cheese" },
  eggs: { category: "Dairy Products", kgCo2ePerKg: 4.67, source: "Eggs" },
  rice: { category: "Canned & Dry", kgCo2ePerKg: 4.45, source: "Rice" },
  pulses: { category: "Canned & Dry", kgCo2ePerKg: 1.79, source: "Other Pulses" },
  peas: { category: "Canned & Dry", kgCo2ePerKg: 0.98, source: "Peas" },
  nuts: { category: "Canned & Dry", kgCo2ePerKg: 0.43, source: "Nuts" },
  groundnuts: { category: "Canned & Dry", kgCo2ePerKg: 3.23, source: "Groundnuts" },
  oatmeal: { category: "Canned & Dry", kgCo2ePerKg: 2.48, source: "Oatmeal" },
  maize: { category: "Canned & Dry", kgCo2ePerKg: 1.7, source: "Maize" },
  beet_sugar: { category: "Canned & Dry", kgCo2ePerKg: 1.81, source: "Beet Sugar" },
  cane_sugar: { category: "Canned & Dry", kgCo2ePerKg: 3.2, source: "Cane Sugar" },
  tofu: { category: "Canned & Dry", kgCo2ePerKg: 3.16, source: "Tofu" },
  soy_milk: { category: "Canned & Dry", kgCo2ePerKg: 0.98, source: "Soy milk" },
  coffee: { category: "Canned & Dry", kgCo2ePerKg: 28.53, source: "Coffee" },
  dark_chocolate: { category: "Canned & Dry", kgCo2ePerKg: 46.65, source: "Dark Chocolate" },
  poultry: { category: "Other", kgCo2ePerKg: 9.87, source: "Poultry Meat" },
  pig_meat: { category: "Other", kgCo2ePerKg: 12.31, source: "Pig Meat" },
  lamb: { category: "Other", kgCo2ePerKg: 39.72, source: "Lamb & Mutton" },
  beef_dairy_herd: { category: "Other", kgCo2ePerKg: 33.3, source: "Beef (dairy herd)" },
  beef_beef_herd: { category: "Other", kgCo2ePerKg: 99.48, source: "Beef (beef herd)" },
  fish_farmed: { category: "Other", kgCo2ePerKg: 13.63, source: "Fish (farmed)" },
  prawns_farmed: { category: "Other", kgCo2ePerKg: 26.87, source: "Prawns (farmed)" },
  mixed_meal: { category: "Other", kgCo2ePerKg: null, source: null },
} as const satisfies Record<string, FoodTypeFactor>

export type FoodType = keyof typeof FOOD_TYPES

export function isFoodType(v: string | null | undefined): v is FoodType {
  return !!v && v in FOOD_TYPES
}

/** Türü seçilmemiş ilanlarda kullanılan varsayılan tür (veritabanındaki default_food_type ile aynı). */
export function defaultFoodType(category: string): FoodType {
  switch (category) {
    case "Fruits & Vegetables":
      return "other_vegetables"
    case "Bread & Bakery":
      return "bread_wheat"
    case "Dairy Products":
      return "milk"
    case "Canned & Dry":
      return "pulses"
    default:
      return "mixed_meal"
  }
}

/** Bir kategorideki türler (form seçimi için). */
export function foodTypesForCategory(category: string): FoodType[] {
  return (Object.keys(FOOD_TYPES) as FoodType[]).filter((k) => FOOD_TYPES[k].category === category)
}

/**
 * Tahmini önlenen CO₂e (kg). Kaynağı olmayan tür için null döner
 * (arayüz bunu "hesaplanmadı" olarak gösterir, 0 diye yanıltmaz).
 */
export function estimateCo2eKg(foodType: string | null | undefined, weightKg: number | null | undefined): number | null {
  if (!isFoodType(foodType) || weightKg == null || !(weightKg > 0)) return null
  const f = FOOD_TYPES[foodType].kgCo2ePerKg
  if (f == null) return null
  return Math.round(weightKg * f * 100) / 100
}

/** Miktar ve birimden ağırlık (kg) — yalnızca kütle/hacim birimlerinde hesaplanabilir. */
export function weightFromQuantity(quantity: number | null, unit: string | null): number | null {
  if (quantity == null || !(quantity > 0)) return null
  switch (unit) {
    case "kg":
      return quantity
    case "g":
      return quantity / 1000
    case "l":
      return quantity // 1 L ≈ 1 kg varsayımı
    case "ml":
      return quantity / 1000
    default:
      return null // adet / porsiyon / paket: ağırlığı kullanıcı girer
  }
}

export function formatCo2Kg(value: number): string {
  if (value >= 100) return value.toFixed(0)
  if (value >= 10) return value.toFixed(1)
  return value.toFixed(2)
}
