"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { useFoodShare } from "@/contexts/food-share-context"
import { useLocale } from "@/contexts/locale-context"
import { useErrorMessage } from "@/hooks/use-error-message"
import { CATEGORY_KEYS } from "@/lib/constants/food-share"
import type { Listing } from "@/lib/types/food-share"
import { todayStr } from "@/lib/utils/food-share"
import { isListingLocked } from "@/lib/utils/listing-status"
import {
  ListingDetailFields,
  parseQuantity,
  type ListingDetailValues,
} from "./listing-detail-fields"
import { ListingImpactFields, parseImpactValues, type ImpactValues } from "./listing-impact-fields"

/**
 * İlan düzenleme penceresi (yalnızca ilan sahibi açabilir).
 * Konum ve fotoğraf burada değiştirilmez; gerekiyorsa ilan silinip yeniden
 * oluşturulabilir. Rezerve/teslim edilmiş ilan veritabanı tarafından da
 * kilitlidir (GP_LISTING_LOCKED).
 */
export function ListingEditDialog({
  listing,
  onOpenChange,
  onSaved,
}: {
  listing: Listing | null
  onOpenChange: (open: boolean) => void
  onSaved?: () => void
}) {
  const { updateListing } = useFoodShare()
  const { t, categoryLabel } = useLocale()
  const toMessage = useErrorMessage()

  const [name, setName] = useState("")
  const [category, setCategory] = useState("")
  const [expiry, setExpiry] = useState("")
  const [impactValues, setImpactValues] = useState<ImpactValues>({ foodType: "", weightKg: "", valueTry: "" })
  const [details, setDetails] = useState<ListingDetailValues>({
    description: "",
    quantity: "",
    unit: "",
    storage: "",
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  // Pencere her açıldığında form ilanın güncel değerleriyle doldurulur.
  useEffect(() => {
    if (!listing) return
    setName(listing.name)
    setCategory(listing.category)
    setExpiry(listing.expiryDate)
    setImpactValues({
      foodType: listing.foodType ?? "",
      weightKg: listing.weightKg != null ? String(listing.weightKg) : "",
      valueTry: listing.estimatedValueTry != null ? String(listing.estimatedValueTry) : "",
    })
    setDetails({
      description: listing.description ?? "",
      quantity: listing.quantity != null ? String(listing.quantity) : "",
      unit: listing.unit ?? "",
      storage: listing.storageConditions ?? "",
    })
    setErrors({})
  }, [listing])

  const locked = listing ? isListingLocked(listing.status) : false

  const save = async () => {
    if (!listing) return
    const e: Record<string, string> = {}
    if (!name.trim()) e.name = t("shareForm.errName")
    if (!category) e.category = t("shareForm.errCategory")
    if (!expiry || expiry < todayStr()) e.expiry = t("shareForm.errExpiry")
    const impact = parseImpactValues(impactValues)
    if (impact.errors.weight) e.weight = t("impactForm.errWeight")
    if (impact.errors.value) e.value = t("impactForm.errValue")
    const qty = parseQuantity(details.quantity)
    if (!qty.ok) e.quantity = t("shareExtra.errQuantity")
    setErrors(e)
    if (Object.keys(e).length) return

    setBusy(true)
    try {
      await updateListing(listing.id, {
        name: name.trim(),
        category,
        expiryDate: expiry,
        description: details.description.trim() || null,
        quantity: qty.value,
        unit: details.unit || null,
        storageConditions: details.storage || null,
        foodType: impactValues.foodType || null,
        weightKg: impact.weightKg,
        estimatedValueTry: impact.valueTry,
      })
      toast.success(t("edit.toastSaved"))
      onOpenChange(false)
      onSaved?.()
    } catch (err) {
      toast.error(toMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const field =
    "w-full px-4 py-3 rounded-xl bg-background border focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
  const label = "text-xs font-bold uppercase tracking-wider text-muted-foreground"

  return (
    <Dialog open={!!listing} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("edit.title")}</DialogTitle>
        </DialogHeader>
        {locked ? (
          <p className="text-sm text-muted-foreground">{t("edit.locked")}</p>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="edit-name" className={label}>{t("shareForm.itemName")}</label>
              <input
                id="edit-name"
                value={name}
                maxLength={120}
                onChange={(e) => setName(e.target.value)}
                className={`${field} ${errors.name ? "border-destructive" : "border-border"}`}
              />
              {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="edit-category" className={label}>{t("shareForm.category")}</label>
                <select
                  id="edit-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className={`${field} ${errors.category ? "border-destructive" : "border-border"}`}
                >
                  <option value="">{t("shareForm.selectCategory")}</option>
                  {CATEGORY_KEYS.map((c) => (
                    <option key={c} value={c}>{categoryLabel(c)}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label htmlFor="edit-expiry" className={label}>{t("shareForm.bestBefore")}</label>
                <input
                  id="edit-expiry"
                  type="date"
                  min={todayStr()}
                  value={expiry}
                  onChange={(e) => setExpiry(e.target.value)}
                  className={`${field} ${errors.expiry ? "border-destructive" : "border-border"}`}
                />
                {errors.expiry && <p className="text-xs text-destructive">{errors.expiry}</p>}
              </div>
            </div>
            <ListingDetailFields value={details} onChange={setDetails} quantityError={errors.quantity} />
            <ListingImpactFields
              category={category}
              quantity={details.quantity}
              unit={details.unit}
              value={impactValues}
              onChange={setImpactValues}
              weightError={errors.weight}
              valueError={errors.value}
            />
            <div className="flex gap-2 justify-end pt-2">
              <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
                {t("common.cancel")}
              </Button>
              <Button onClick={() => void save()} disabled={busy}>
                {busy ? t("common.saving") : t("common.save")}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
