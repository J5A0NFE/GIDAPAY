"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { ArrowLeft, Calendar, MapPin, MessageCircle, Package, Pencil, Thermometer, User } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useAuthContext } from "@/contexts/auth-context"
import { useFoodShare } from "@/contexts/food-share-context"
import { useLocale } from "@/contexts/locale-context"
import { fetchListingById } from "@/lib/api/listings"
import type { Listing } from "@/lib/types/food-share"
import { categoryEmoji, fmtDateShort, formatQuantity } from "@/lib/utils/food-share"
import { formatTry } from "@/lib/utils/format"
import { canReserve, effectiveListingStatus, isListingLocked } from "@/lib/utils/listing-status"
import { chatHref } from "@/lib/utils/chat-link"
import { ListingEditDialog } from "./listing-edit-dialog"
import { ReserveDialog } from "./reserve-dialog"
import { ListingStatusBadge } from "./status-badge"
import { useOpenAuth } from "./app-shell"

// Leaflet tarayıcı API'lerine ihtiyaç duyduğu için sunucuda render edilmez.
const LeafletMap = dynamic(() => import("./leaflet-map").then((m) => m.LeafletMap), {
  ssr: false,
  loading: () => <div className="h-64 rounded-2xl bg-muted/40 animate-pulse" />,
})

/** İlan detay sayfası: tüm bilgiler, küçük harita ve rol bazlı işlemler. */
export function ListingDetailView({ id }: { id: string }) {
  const { user, profile } = useAuthContext()
  const { dataVersion } = useFoodShare()
  const { t, categoryLabel, dateLocale } = useLocale()
  const openAuth = useOpenAuth()

  const [listing, setListing] = useState<Listing | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reserveOpen, setReserveOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setListing(await fetchListingById(id))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    void load()
  }, [load, dataVersion])

  const popupLabels = useMemo(
    () => ({
      status: (l: Listing) => t(`status.${effectiveListingStatus(l)}`),
      category: (l: Listing) => categoryLabel(l.category),
      details: t("mapExtra.viewDetails"),
    }),
    [t, categoryLabel]
  )

  // Harita merkezi: yalnızca ilan konumu değişince yeni nesne üretilir
  // (her render'da yeni nesne haritayı tekrar tekrar ortalardı).
  const detailLat = listing?.lat ?? null
  const detailLng = listing?.lng ?? null
  const detailCenter = useMemo(
    () => (detailLat != null && detailLng != null ? { lat: detailLat, lng: detailLng, zoom: 14 } : null),
    [detailLat, detailLng]
  )

  if (loading && !listing) {
    return <Frame><div className="h-96 rounded-3xl bg-muted/40 animate-pulse" aria-busy="true" /></Frame>
  }
  if (error) {
    return (
      <Frame>
        <p className="text-destructive" role="alert">{error}</p>
        <Button variant="outline" className="mt-4" onClick={() => void load()}>{t("common.retry")}</Button>
      </Frame>
    )
  }
  if (!listing) {
    return <Frame><p className="text-muted-foreground">{t("detail.notFound")}</p></Frame>
  }

  const status = effectiveListingStatus(listing)
  const isOwner = user?.id === listing.ownerId
  const reservedByMe = !!user && listing.reservedById === user.id && status === "reserved"
  const quantityText = formatQuantity(listing.quantity, listing.unit ? t(`units.${listing.unit}`) : null)
  const hasLocation = listing.lat != null && listing.lng != null

  return (
    <Frame>
      <div className="glass rounded-3xl overflow-hidden">
        <div className="relative h-56 sm:h-72 bg-gradient-to-br from-primary/10 to-secondary/10 flex items-center justify-center text-7xl">
          {listing.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={listing.photo} alt={listing.name} className="absolute inset-0 w-full h-full object-cover" />
          ) : (
            categoryEmoji(listing.category)
          )}
          <div className="absolute top-4 left-4 px-3 py-1 rounded-full bg-primary/90 text-xs font-semibold text-primary-foreground">
            {categoryLabel(listing.category)}
          </div>
          <ListingStatusBadge status={status} className="absolute top-4 right-4" />
        </div>

        <div className="p-5 sm:p-8 grid gap-8 lg:grid-cols-[1fr_320px]">
          <div className="space-y-5">
            <h1 className="text-2xl sm:text-3xl font-bold">{listing.name}</h1>
            {listing.description && (
              <p className="text-muted-foreground whitespace-pre-line">{listing.description}</p>
            )}
            <dl className="grid sm:grid-cols-2 gap-3 text-sm">
              <Info icon={<Calendar className="w-4 h-4 text-accent" />} text={t("detail.expires", { date: fmtDateShort(listing.expiryDate, dateLocale) })} />
              <Info icon={<MapPin className="w-4 h-4 text-primary" />} text={[listing.neighborhood, listing.city, listing.country].filter(Boolean).join(", ")} />
              {quantityText && <Info icon={<Package className="w-4 h-4 text-primary" />} text={`${t("cardExtra.quantity")}: ${quantityText}`} />}
              {listing.storageConditions && (
                <Info icon={<Thermometer className="w-4 h-4 text-accent" />} text={`${t("cardExtra.storage")}: ${t(`storage.${listing.storageConditions}`)}`} />
              )}
              {listing.ownerUsername && <Info icon={<User className="w-4 h-4 text-secondary" />} text={t("detail.postedBy", { name: listing.ownerUsername })} />}
              <Info icon={<Calendar className="w-4 h-4 text-muted-foreground" />} text={t("detail.postedOn", { date: fmtDateShort(listing.createdAt.slice(0, 10), dateLocale) })} />
            </dl>
            <div className="flex flex-wrap gap-2 text-xs">
              {listing.foodType && (
                <span className="px-2.5 py-1 rounded-full bg-muted">{t(`foodTypes.${listing.foodType}`)}</span>
              )}
              {listing.weightKg != null && <span className="px-2.5 py-1 rounded-full bg-muted">~{listing.weightKg} kg</span>}
              {listing.estimatedValueTry != null && (
                <span className="px-2.5 py-1 rounded-full bg-muted">{formatTry(listing.estimatedValueTry)}</span>
              )}
              <span className="px-2.5 py-1 rounded-full bg-secondary/10 text-secondary font-semibold">
                {listing.carbonValue > 0 ? t("card.co2Estimate", { kg: listing.carbonValue }) : t("impactForm.co2NotCounted")}
              </span>
            </div>

            {/* Rol bazlı işlemler */}
            <div className="flex flex-wrap gap-2 pt-2">
              {isOwner ? (
                <>
                  <p className="w-full text-sm text-muted-foreground">{t("detail.ownerView")}</p>
                  {!isListingLocked(listing.status) && (
                    <Button variant="outline" onClick={() => setEditOpen(true)}>
                      <Pencil className="w-4 h-4 mr-1" />
                      {t("common.edit")}
                    </Button>
                  )}
                  <Button variant="outline" asChild>
                    <Link href="/rezervasyonlarim">{t("nav.reservations")}</Link>
                  </Button>
                  <Button variant="outline" asChild>
                    <Link href={chatHref(listing.id)}>
                      <MessageCircle className="w-4 h-4 mr-1" />
                      {t("nav.messages")}
                    </Link>
                  </Button>
                </>
              ) : reservedByMe ? (
                <>
                  <p className="w-full text-sm text-primary font-medium">{t("detail.reservedByYou")}</p>
                  <Button asChild>
                    <Link href="/rezervasyonlarim">{t("detail.seeReservation")}</Link>
                  </Button>
                </>
              ) : status === "available" ? (
                <Button
                  className="bg-gradient-to-r from-primary to-secondary"
                  onClick={() => {
                    if (!user) return openAuth()
                    if (canReserve(listing, user.id)) setReserveOpen(true)
                  }}
                >
                  {t("detail.reserve")}
                </Button>
              ) : null}
              {!isOwner && user && (
                <Button variant="outline" asChild>
                  <Link href={chatHref(listing.id, listing.ownerId)}>
                    <MessageCircle className="w-4 h-4 mr-1" />
                    {t("card.message")}
                  </Link>
                </Button>
              )}
            </div>
          </div>

          {hasLocation && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t("detail.approxLocation")}</p>
              <LeafletMap
                listings={[listing]}
                centerOn={detailCenter}
                popupLabels={popupLabels}
                heightClass="h-64"
              />
            </div>
          )}
        </div>
      </div>

      <ReserveDialog listing={reserveOpen ? listing : null} onOpenChange={setReserveOpen} />
      <ListingEditDialog listing={editOpen ? listing : null} onOpenChange={setEditOpen} />

    </Frame>
  )
}

function Info({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex items-center gap-2">
      {icon}
      <span>{text}</span>
    </div>
  )
}

function Frame({ children }: { children: React.ReactNode }) {
  const { t } = useLocale()
  return (
    <section className="pt-28 pb-16 lg:pt-32">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <Button variant="ghost" size="sm" asChild className="mb-4">
          <Link href="/#listings">
            <ArrowLeft className="w-4 h-4 mr-1" />
            {t("common.back")}
          </Link>
        </Button>
        {children}
      </div>
    </section>
  )
}
