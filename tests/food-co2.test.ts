import { describe, expect, it } from "vitest"
import fs from "node:fs"
import path from "node:path"
import {
  FOOD_TYPES,
  defaultFoodType,
  estimateCo2eKg,
  foodTypesForCategory,
  weightFromQuantity,
} from "@/lib/emissions/food-co2"

/** 005 migration'ındaki emission_factors satırlarını okur. */
function sqlFactors() {
  const sql = fs.readFileSync(path.join(__dirname, "../supabase/migrations/005_impact_messaging_badges.sql"), "utf8")
  const rows = [...sql.matchAll(/\('([a-z_]+)', '([^']+)', (null|[\d.]+), (?:null|'[^']*')\)/g)]
  return Object.fromEntries(rows.map((m) => [m[1], { category: m[2], value: m[3] === "null" ? null : Number(m[3]) }]))
}

describe("emisyon katsayıları", () => {
  it("TypeScript tablosu ile veritabanı tablosu birebir aynı", () => {
    const db = sqlFactors()
    expect(Object.keys(db).sort()).toEqual(Object.keys(FOOD_TYPES).sort())
    for (const [k, v] of Object.entries(FOOD_TYPES)) {
      expect(db[k], k).toEqual({ category: v.category, value: v.kgCo2ePerKg })
    }
  })
  it("her kategorinin varsayılan türü o kategoriye ait", () => {
    for (const c of ["Fruits & Vegetables", "Bread & Bakery", "Dairy Products", "Canned & Dry", "Other"]) {
      expect(foodTypesForCategory(c)).toContain(defaultFoodType(c))
    }
  })
})

describe("estimateCo2eKg", () => {
  it("kg × katsayı (Poore & Nemecek 2018)", () => {
    expect(estimateCo2eKg("cheese", 2)).toBe(47.76)
    expect(estimateCo2eKg("bread_wheat", 1)).toBe(1.57)
  })
  it("kaynağı olmayan tür, bilinmeyen tür veya ağırlık yoksa null (0 değil)", () => {
    expect(estimateCo2eKg("mixed_meal", 3)).toBeNull()
    expect(estimateCo2eKg("unicorn", 3)).toBeNull()
    expect(estimateCo2eKg("cheese", null)).toBeNull()
  })
})

describe("weightFromQuantity", () => {
  it("kütle ve hacim birimlerini kg'a çevirir", () => {
    expect(weightFromQuantity(500, "g")).toBe(0.5)
    expect(weightFromQuantity(2, "l")).toBe(2)
    expect(weightFromQuantity(250, "ml")).toBe(0.25)
  })
  it("adet/porsiyon/paket için tahmin yapmaz", () => {
    expect(weightFromQuantity(3, "piece")).toBeNull()
    expect(weightFromQuantity(3, "pack")).toBeNull()
  })
})
