"use client"

import { useEffect, useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { fetchReviewsForListing, upsertReview } from "@/lib/api/reviews"
import { useLocale } from "@/contexts/locale-context"
import type { ReviewWithProfile } from "@/lib/types/food-share"
import { toast } from "sonner"

interface ReviewDialogProps {
  open: boolean
  onOpenChange: (v: boolean) => void
  listingId: string | null
  listingName: string
  userId: string | null
}

export function ReviewDialog({
  open,
  onOpenChange,
  listingId,
  listingName,
  userId,
}: ReviewDialogProps) {
  const { t, dateLocale } = useLocale()
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState("")
  const [list, setList] = useState<ReviewWithProfile[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open || !listingId) return
    setRating(0)
    setComment("")
    setLoading(true)
    fetchReviewsForListing(listingId)
      .then(setList)
      .finally(() => setLoading(false))
  }, [open, listingId])

  const submit = async () => {
    if (!userId || !listingId) return
    if (!rating) {
      toast.message(t("review.selectRating"))
      return
    }
    const { error } = await upsertReview({
      listingId,
      userId,
      rating,
      comment: comment.trim() || null,
    })
    if (error) {
      toast.error(error.message || t("review.failed"))
      return
    }
    toast.success(t("review.saved"))
    setList(await fetchReviewsForListing(listingId))
    setRating(0)
    setComment("")
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("review.title")}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {t("review.rateListing", { name: listingName })}
        </p>
        <div className="flex gap-1 py-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setRating(n)}
              className={`text-3xl leading-none ${
                n <= rating ? "text-amber-500" : "text-muted-foreground/40"
              }`}
            >
              ★
            </button>
          ))}
        </div>
        <Textarea
          placeholder={t("review.comment")}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={3}
        />
        <Button onClick={submit} className="w-full">
          {t("review.submit")}
        </Button>
        <div className="space-y-2 border-t border-border pt-3">
          <p className="text-xs font-semibold text-muted-foreground uppercase">
            {t("review.recent")}
          </p>
          {loading && <p className="text-sm text-muted-foreground">{t("review.loading")}</p>}
          {!loading && list.length === 0 && (
            <p className="text-sm text-muted-foreground">{t("review.empty")}</p>
          )}
          {list.map((r, i) => (
            <div key={i} className="rounded-lg border border-border p-3 text-sm">
              <div className="font-semibold text-primary">
                {r.profiles?.username ?? t("review.anonymous")}{" "}
                <span className="text-amber-500">{"★".repeat(r.rating)}</span>
              </div>
              {r.comment && <p className="mt-1 text-muted-foreground">{r.comment}</p>}
              <p className="text-xs text-muted-foreground mt-1">
                {new Date(r.created_at).toLocaleDateString(dateLocale)}
              </p>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
