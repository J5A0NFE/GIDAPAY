"use client"

import { motion } from "framer-motion"
import {
  MapPin,
  Clock,
  User,
  Leaf,
  Share2,
  MessageCircle,
  Trash2,
  Pencil,
  Package,
  Thermometer,
  Map as MapIcon,
} from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import Image from "next/image"
import type { Listing } from "@/lib/types/food-share"
import {
  categoryEmoji,
  daysLeft,
  fmtDateShort,
  formatDistanceKm,
  formatQuantity,
  haversineKm,
} from "@/lib/utils/food-share"
import { useLocale } from "@/contexts/locale-context"
import { canReserve, effectiveListingStatus, isListingLocked } from "@/lib/utils/listing-status"
import { ListingStatusBadge } from "./status-badge"

interface FoodCardProps {
  listing: Listing
  index?: number
  userLat: number | null
  userLng: number | null
  currentUserId: string | null
  onRequest: () => void
  onChat: () => void
  onDelete: () => void
  onEdit: () => void
  onShowOnMap: () => void
  onShare: () => void
}

export function FoodCard({
  listing: p,
  index = 0,
  userLat,
  userLng,
  currentUserId,
  onRequest,
  onChat,
  onDelete,
  onEdit,
  onShowOnMap,
  onShare,
}: FoodCardProps) {
  const { t, categoryLabel, dateLocale } = useLocale()
  // Ekranda gösterilen durum (tarihi geçmiş "available" → "expired").
  const status = effectiveListingStatus(p)
  const isReserved = status !== "available"
  const dl = daysLeft(p.expiryDate)
  const isOwner = !!(currentUserId && currentUserId === p.ownerId)
  // Giriş yapmamış kullanıcıya da "Talep et" gösterilir; tıklayınca giriş istenir.
  const showRequest = status === "available" && !isOwner && (currentUserId == null || canReserve(p, currentUserId))
  const quantityText = formatQuantity(p.quantity, p.unit ? t(`units.${p.unit}`) : null)
  // Sunucunun hesapladığı tahmin (ağırlık × tür katsayısı). 0 = hesaplanamadı.
  const co2Kg = p.carbonValue > 0 ? p.carbonValue : null

  let urgencyClass = ""
  let expiryLabel = ""
  if (dl <= 1) {
    urgencyClass = "text-destructive font-semibold"
    expiryLabel = t("card.lastDay")
  } else if (dl <= 3) {
    urgencyClass = "text-amber-600 font-medium"
    expiryLabel = t("card.daysLeft", { days: dl })
  } else {
    expiryLabel = t("card.daysLeft", { days: dl })
  }

  const dist =
    userLat != null && userLng != null && p.lat != null && p.lng != null
      ? formatDistanceKm(haversineKm(userLat, userLng, p.lat, p.lng))
      : null

  const loc = [p.neighborhood, p.city, p.country].filter(Boolean).join(", ")
  const imageUrl =
    p.photo ||
    `https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400&h=300&fit=crop`

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay: index * 0.05, duration: 0.5 }}
      whileHover={{ y: -8 }}
      id={`listing-${p.id}`}
      className={`group relative glass rounded-2xl overflow-hidden ${
        isReserved ? "opacity-60" : ""
      }`}
    >
      <div
        className={`h-1 w-full ${
          isReserved ? "bg-muted" : "bg-gradient-to-r from-secondary via-primary to-accent"
        }`}
      />

      <div className="relative h-44 overflow-hidden bg-muted/30">
        {p.photo ? (
          <Image
            src={imageUrl}
            alt={p.name}
            fill
            className="object-cover transition-transform duration-500 group-hover:scale-110"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-5xl bg-gradient-to-br from-primary/10 to-secondary/10">
            {categoryEmoji(p.category)}
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-background/80 via-transparent to-transparent" />

        <div className="absolute top-3 left-3 px-3 py-1 rounded-full bg-primary/90 backdrop-blur-sm text-xs font-semibold text-primary-foreground max-w-[70%] truncate">
          {categoryLabel(p.category)}
        </div>

        <div className="absolute top-3 right-3">
          <ListingStatusBadge status={status} className="backdrop-blur-sm" />
        </div>

        {dl <= 1 && (
          <div className="absolute bottom-3 left-3 px-2 py-0.5 rounded bg-destructive/90 text-[10px] font-bold text-white">
            {t("card.lastDayBadge")}
          </div>
        )}
      </div>

      <div className="p-5">
        <h3 className="font-bold text-lg mb-3 line-clamp-2 group-hover:text-primary transition-colors">
          <Link href={`/ilan/${encodeURIComponent(p.id)}`} className="hover:underline">
            {p.name}
          </Link>
        </h3>

        <div className="space-y-2 mb-4">
          <div className="flex items-start gap-2 text-sm text-muted-foreground">
            <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            <span className="line-clamp-2 flex-1">{loc}</span>
            {dist && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium shrink-0">
                {dist}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Clock className="w-4 h-4 text-accent shrink-0" />
            <span className={urgencyClass}>
              {fmtDateShort(p.expiryDate, dateLocale)} — {expiryLabel}
            </span>
          </div>

          {(quantityText || p.storageConditions) && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground flex-wrap">
              {quantityText && (
                <span className="inline-flex items-center gap-1">
                  <Package className="w-4 h-4 text-primary shrink-0" />
                  {quantityText}
                </span>
              )}
              {p.storageConditions && (
                <span className="inline-flex items-center gap-1">
                  <Thermometer className="w-4 h-4 text-accent shrink-0" />
                  {t(`storage.${p.storageConditions}`)}
                </span>
              )}
            </div>
          )}

          {p.ownerUsername && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <User className="w-4 h-4 text-secondary shrink-0" />
              <span>{p.ownerUsername}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 mb-4 flex-wrap text-xs">
          {p.weightKg != null && (
            <span className="px-2.5 py-1 rounded-full bg-muted text-muted-foreground">
              {p.foodType ? `${t(`foodTypes.${p.foodType}`)} · ` : ""}~{p.weightKg} kg
            </span>
          )}
          {co2Kg != null && (
            <span
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary/10 border border-secondary/20 font-semibold text-secondary"
              title={t("stats.methodTitle")}
            >
              <Leaf className="w-3.5 h-3.5" />
              {t("card.co2Estimate", { kg: co2Kg })}
            </span>
          )}
        </div>

        {!showRequest ? (
          <Button asChild variant="outline" className="w-full rounded-xl mb-2">
            <Link href={`/ilan/${encodeURIComponent(p.id)}`}>{t("common.details")}</Link>
          </Button>
        ) : (
          <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} className="mb-2">
            <Button
              className="w-full rounded-xl bg-gradient-to-r from-primary to-secondary font-semibold"
              onClick={onRequest}
            >
              <MessageCircle className="w-4 h-4 mr-2" />
              {t("card.request")}
            </Button>
          </motion.div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" size="sm" className="rounded-xl" onClick={onShare}>
            <Share2 className="w-3.5 h-3.5 mr-1" />
            {t("card.share")}
          </Button>
          <Button variant="outline" size="sm" className="rounded-xl" onClick={onChat}>
            <MessageCircle className="w-3.5 h-3.5 mr-1" />
            {isOwner ? t("card.messageInbox") : t("card.message")}
          </Button>
          {p.lat != null && p.lng != null && (
            <Button variant="outline" size="sm" className="rounded-xl" onClick={onShowOnMap}>
              <MapIcon className="w-3.5 h-3.5 mr-1" />
              {t("listingsExtra.showOnMap")}
            </Button>
          )}
          {/* Düzenle/Sil yalnızca ilan sahibine ve ilan kilitli değilken gösterilir.
              Veritabanı da aynı kuralı uygular. */}
          {isOwner && !isListingLocked(p.status) && (
            <>
              <Button variant="outline" size="sm" className="rounded-xl" onClick={onEdit}>
                <Pencil className="w-3.5 h-3.5 mr-1" />
                {t("common.edit")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl border-destructive/40 text-destructive hover:bg-destructive/10"
                onClick={onDelete}
              >
                <Trash2 className="w-3.5 h-3.5 mr-1" />
                {t("card.delete")}
              </Button>
            </>
          )}
        </div>
      </div>
    </motion.div>
  )
}
