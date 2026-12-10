"use client"

/**
 * İlan formlarında etki hesabına giren alanlar:
 *  - Yiyecek türü (kategoriye göre süzülür; CO₂e katsayısını belirler)
 *  - Tahmini ağırlık (kg) — miktar kg/g/L/mL girilmişse otomatik önerilir
 *  - Tahmini piyasa değeri (TL) — isteğe bağlı, ilan sahibinin beyanı
 * Altında, kullanılan katsayıyla birlikte "tahmini" olduğu açıkça yazan bir CO₂e önizlemesi gösterilir.
 * Kesin değer sunucuda aynı tabloyla hesaplanır.
 */
import { useEffect } from "react"
import { useLocale } from "@/contexts/locale-context"
import {
  FOOD_TYPES,
  defaultFoodType,
  estimateCo2eKg,
  foodTypesForCategory,
  isFoodType,
  weightFromQuantity,
} from "@/lib/emissions/food-co2"

export interface ImpactValues {
  foodType: string
  /** Formda metin; gönderirken sayıya çevrilir. */
  weightKg: string
  valueTry: string
}

export const emptyImpactValues: ImpactValues = { foodType: "", weightKg: "", valueTry: "" }

/** Doğrulama: ağırlık zorunlu (0,01–1000 kg), değer isteğe bağlı (0–1.000.000 TL). */
export function parseImpactValues(v: ImpactValues): {
  weightKg: number | null
  valueTry: number | null
  errors: { weight?: string; value?: string }
} {
  const errors: { weight?: string; value?: string } = {}
  const w = Number(v.weightKg.replace(",", "."))
  const weightKg = v.weightKg.trim() && Number.isFinite(w) && w > 0 && w <= 1000 ? w : null
  if (weightKg == null) errors.weight = "weight"
  let valueTry: number | null = null
  if (v.valueTry.trim()) {
    const n = Number(v.valueTry.replace(",", "."))
    if (Number.isFinite(n) && n >= 0 && n <= 1_000_000) valueTry = n
    else errors.value = "value"
  }
  return { weightKg, valueTry, errors }
}

const field =
  "w-full px-4 py-3 rounded-xl bg-background border focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
const labelCls = "text-xs font-bold uppercase tracking-wider text-muted-foreground"

export function ListingImpactFields({
  category,
  quantity,
  unit,
  value,
  onChange,
  weightError,
  valueError,
}: {
  category: string
  quantity: string
  unit: string
  value: ImpactValues
  onChange: (next: ImpactValues) => void
  weightError?: string
  valueError?: string
}) {
  const { t } = useLocale()
  const types = category ? foodTypesForCategory(category) : []

  // Kategori değişince tür o kategoriye ait değilse varsayılan türe geç.
  useEffect(() => {
    if (!category) return
    if (!isFoodType(value.foodType) || FOOD_TYPES[value.foodType].category !== category) {
      onChange({ ...value, foodType: defaultFoodType(category) })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category])

  // Miktar kütle/hacim birimindeyse ağırlığı otomatik doldur (kullanıcı değiştirebilir).
  useEffect(() => {
    const q = Number(quantity.replace(",", "."))
    const w = weightFromQuantity(Number.isFinite(q) ? q : null, unit || null)
    if (w != null) onChange({ ...value, weightKg: String(Math.round(w * 1000) / 1000) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quantity, unit])

  const w = Number(value.weightKg.replace(",", "."))
  const preview = estimateCo2eKg(value.foodType, Number.isFinite(w) ? w : null)
  const factor = isFoodType(value.foodType) ? FOOD_TYPES[value.foodType].kgCo2ePerKg : null

  return (
    <div className="space-y-4">
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="space-y-2 sm:col-span-3">
          <label htmlFor="listing-food-type" className={labelCls}>{t("impactForm.foodType")}</label>
          <select
            id="listing-food-type"
            value={value.foodType}
            disabled={!category}
            onChange={(e) => onChange({ ...value, foodType: e.target.value })}
            className={`${field} border-border cursor-pointer disabled:opacity-50`}
          >
            {!category && <option value="">{t("impactForm.pickCategoryFirst")}</option>}
            {types.map((k) => (
              <option key={k} value={k}>{t(`foodTypes.${k}`)}</option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <label htmlFor="listing-weight" className={labelCls}>{t("impactForm.weight")}</label>
          <input
            id="listing-weight"
            type="text"
            inputMode="decimal"
            value={value.weightKg}
            onChange={(e) => onChange({ ...value, weightKg: e.target.value })}
            className={`${field} ${weightError ? "border-destructive" : "border-border"}`}
          />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <label htmlFor="listing-value" className={labelCls}>{t("impactForm.value")}</label>
          <input
            id="listing-value"
            type="text"
            inputMode="decimal"
            value={value.valueTry}
            placeholder={t("impactForm.valuePlaceholder")}
            onChange={(e) => onChange({ ...value, valueTry: e.target.value })}
            className={`${field} ${valueError ? "border-destructive" : "border-border"}`}
          />
        </div>
      </div>
      {weightError && <p className="text-xs text-destructive">{weightError}</p>}
      {valueError && <p className="text-xs text-destructive">{valueError}</p>}
      <p className="text-xs text-muted-foreground">
        {preview != null
          ? t("impactForm.preview", { kg: preview, factor: factor ?? 0 })
          : value.foodType === "mixed_meal"
            ? t("impactForm.noFactor")
            : t("impactForm.weightHint")}
      </p>
    </div>
  )
}
