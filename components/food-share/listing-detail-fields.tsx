"use client"

/**
 * İlan oluşturma ve düzenleme formlarında ortak kullanılan ek alanlar:
 * açıklama, miktar + birim, saklama koşulu.
 * Durum (state) bu bileşende tutulmaz; üst form `value` ve `onChange` ile yönetir.
 */
import { useLocale } from "@/contexts/locale-context"
import type { QuantityUnit, StorageCondition } from "@/lib/types/food-share"

export const UNIT_OPTIONS: QuantityUnit[] = ["kg", "g", "l", "ml", "piece", "portion", "pack"]
export const STORAGE_OPTIONS: StorageCondition[] = ["room", "fridge", "freezer"]

export interface ListingDetailValues {
  description: string
  /** Formda metin olarak tutulur; gönderirken sayıya çevrilir. */
  quantity: string
  unit: QuantityUnit | ""
  storage: StorageCondition | ""
}

export const emptyDetailValues: ListingDetailValues = {
  description: "",
  quantity: "",
  unit: "",
  storage: "",
}

/** Formdaki miktarı doğrular. Boş bırakılabilir; doluysa 0 < q ≤ 10000 olmalı. */
export function parseQuantity(raw: string): { ok: boolean; value: number | null } {
  if (!raw.trim()) return { ok: true, value: null }
  const n = Number(raw.replace(",", "."))
  if (!Number.isFinite(n) || n <= 0 || n > 10000) return { ok: false, value: null }
  return { ok: true, value: n }
}

const inputClass =
  "w-full px-4 py-3 rounded-xl bg-background border focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all"
const labelClass = "text-xs font-bold uppercase tracking-wider text-muted-foreground"

export function ListingDetailFields({
  value,
  onChange,
  quantityError,
}: {
  value: ListingDetailValues
  onChange: (next: ListingDetailValues) => void
  quantityError?: string
}) {
  const { t } = useLocale()
  const set = <K extends keyof ListingDetailValues>(k: K, v: ListingDetailValues[K]) =>
    onChange({ ...value, [k]: v })

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label htmlFor="listing-description" className={labelClass}>
          {t("shareExtra.description")}
        </label>
        <textarea
          id="listing-description"
          value={value.description}
          maxLength={1000}
          rows={3}
          onChange={(e) => set("description", e.target.value)}
          className={`${inputClass} border-border resize-y`}
          placeholder={t("shareExtra.descriptionPlaceholder")}
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="space-y-2">
          <label htmlFor="listing-quantity" className={labelClass}>
            {t("shareExtra.quantity")}
          </label>
          <input
            id="listing-quantity"
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={value.quantity}
            onChange={(e) => set("quantity", e.target.value)}
            className={`${inputClass} ${quantityError ? "border-destructive" : "border-border"}`}
          />
        </div>
        <div className="space-y-2">
          <label htmlFor="listing-unit" className={labelClass}>
            {t("shareExtra.unit")}
          </label>
          <select
            id="listing-unit"
            value={value.unit}
            onChange={(e) => set("unit", e.target.value as QuantityUnit | "")}
            className={`${inputClass} border-border cursor-pointer`}
          >
            <option value="">{t("shareExtra.selectUnit")}</option>
            {UNIT_OPTIONS.map((u) => (
              <option key={u} value={u}>
                {t(`units.${u}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2 col-span-2 sm:col-span-1">
          <label htmlFor="listing-storage" className={labelClass}>
            {t("shareExtra.storage")}
          </label>
          <select
            id="listing-storage"
            value={value.storage}
            onChange={(e) => set("storage", e.target.value as StorageCondition | "")}
            className={`${inputClass} border-border cursor-pointer`}
          >
            <option value="">{t("shareExtra.selectStorage")}</option>
            {STORAGE_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {t(`storage.${s}`)}
              </option>
            ))}
          </select>
        </div>
      </div>
      {quantityError && <p className="text-xs text-destructive">{quantityError}</p>}
    </div>
  )
}
