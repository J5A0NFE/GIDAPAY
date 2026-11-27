"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { useFoodShare } from "@/contexts/food-share-context"
import { useLocale } from "@/contexts/locale-context"
import { useErrorMessage } from "@/hooks/use-error-message"
import type { Listing } from "@/lib/types/food-share"

interface ReserveDialogProps {
  listing: Listing | null
  onOpenChange: (open: boolean) => void
  /** Başarılı rezervasyondan sonra (ör. detay sayfasını tazelemek için). */
  onReserved?: () => void
}

/**
 * Rezervasyon onay penceresi. Kullanıcı isteğe bağlı bir not bırakır;
 * "Onayla" ile `reserve_listing` RPC'si çağrılır. İlan bu arada başkası
 * tarafından alındıysa veritabanı GP_NOT_AVAILABLE döner ve kullanıcıya
 * açık bir mesaj gösterilir.
 */
export function ReserveDialog({ listing, onOpenChange, onReserved }: ReserveDialogProps) {
  const { reserveListingById } = useFoodShare()
  const { t } = useLocale()
  const toMessage = useErrorMessage()
  const router = useRouter()
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)

  const confirm = async () => {
    if (!listing) return
    setBusy(true)
    try {
      await reserveListingById(listing.id, note.trim() || null)
      toast.success(t("listings.toastReserved"), {
        action: { label: t("nav.reservations"), onClick: () => router.push("/rezervasyonlarim") },
      })
      setNote("")
      onOpenChange(false)
      onReserved?.()
    } catch (e) {
      toast.error(toMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AlertDialog open={!!listing} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("listings.requestTitle")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("listings.requestDesc", { name: listing?.name ?? "" })} {t("listingsExtra.requestFlow")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-2">
          <label htmlFor="reserve-note" className="text-xs font-semibold text-muted-foreground">
            {t("listingsExtra.requestNote")}
          </label>
          <Textarea
            id="reserve-note"
            value={note}
            maxLength={300}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t("listingsExtra.requestNotePlaceholder")}
          />
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>{t("listings.cancel")}</AlertDialogCancel>
          <Button onClick={() => void confirm()} disabled={busy}>
            {busy ? t("common.saving") : t("listings.confirm")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
