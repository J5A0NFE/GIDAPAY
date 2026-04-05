"use client"

import { motion } from "framer-motion"
import {
  MapPin,
  Clock,
  User,
  Leaf,
  Share2,
  MessageCircle,
  Star,
  Trash2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import Image from "next/image"
import type { Listing } from "@/lib/types/food-share"
import {
  categoryEmoji,
  daysLeft,
  fmtDateShort,
  formatDistanceKm,
  getCo2ForCategory,
  haversineKm,
} from "@/lib/utils/food-share"

interface FoodCardProps {
  listing: Listing
  index?: number
  userLat: number | null
  userLng: number | null
  currentUserId: string | null
  locale?: string
  onRequest: () => void
  onReview: () => void
  onChat: () => void
  onDelete: () => void
  onShare: () => void
}

export function FoodCard({
  listing: p,
  index = 0,
  userLat,
  userLng,
  currentUserId,
  locale = "en-GB",
  onRequest,
  onReview,
  onChat,
  onDelete,
  onShare,
}: FoodCardProps) {
  const isReserved = p.status === "reserved"
  const dl = daysLeft(p.expiryDate)
  const isOwner = currentUserId && currentUserId === p.ownerId

  let urgencyClass = ""
  let expiryLabel = ""
  if (dl <= 1) {
    urgencyClass = "text-destructive font-semibold"
    expiryLabel = dl <= 0 ? "Last day!" : "Last day!"
  } else if (dl <= 3) {
    urgencyClass = "text-amber-600 font-medium"
    expiryLabel = `${dl} days left`
  } else {
    expiryLabel = `${dl} days left`
  }

  const dist =
    userLat != null && userLng != null && p.lat != null && p.lng != null
      ? formatDistanceKm(haversineKm(userLat, userLng, p.lat, p.lng))
      : null

  const loc = [p.city, p.country].filter(Boolean).join(", ")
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
            src={p.photo}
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
          {p.category}
        </div>

        <div className="absolute top-3 right-3">
          {isReserved ? (
            <span className="px-3 py-1 rounded-full bg-muted/90 backdrop-blur-sm text-xs font-semibold text-muted-foreground">
              Reserved
            </span>
          ) : (
            <span className="px-3 py-1 rounded-full bg-secondary/90 backdrop-blur-sm text-xs font-semibold text-secondary-foreground">
              Available
            </span>
          )}
        </div>

        {dl <= 1 && (
          <div className="absolute bottom-3 left-3 px-2 py-0.5 rounded bg-destructive/90 text-[10px] font-bold text-white">
            LAST DAY
          </div>
        )}
      </div>

      <div className="p-5">
        <h3 className="font-bold text-lg mb-3 line-clamp-2 group-hover:text-primary transition-colors">
          {p.name}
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
              {fmtDateShort(p.expiryDate, locale)} — {expiryLabel}
            </span>
          </div>

          {p.ownerUsername && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <User className="w-4 h-4 text-secondary shrink-0" />
              <span>{p.ownerUsername}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-secondary/10 border border-secondary/20">
            <Leaf className="w-4 h-4 text-secondary" />
            <span className="text-xs font-semibold text-secondary">
              {isReserved
                ? `${getCo2ForCategory(p.category)} kg CO₂ saved`
                : "—"}
            </span>
          </div>
        </div>

        {isReserved ? (
          <Button disabled className="w-full rounded-xl bg-muted text-muted-foreground cursor-not-allowed mb-2">
            Reserved
          </Button>
        ) : (
          <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} className="mb-2">
            <Button
              className="w-full rounded-xl bg-gradient-to-r from-primary to-secondary font-semibold"
              onClick={onRequest}
            >
              <MessageCircle className="w-4 h-4 mr-2" />
              Request Item
            </Button>
          </motion.div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" size="sm" className="rounded-xl" onClick={onShare}>
            <Share2 className="w-3.5 h-3.5 mr-1" />
            Share
          </Button>
          <Button variant="outline" size="sm" className="rounded-xl" onClick={onReview}>
            <Star className="w-3.5 h-3.5 mr-1" />
            Review
          </Button>
          <Button variant="outline" size="sm" className="rounded-xl" onClick={onChat}>
            <MessageCircle className="w-3.5 h-3.5 mr-1" />
            Message
          </Button>
          {isOwner && (
            <Button
              variant="outline"
              size="sm"
              className="rounded-xl border-destructive/40 text-destructive hover:bg-destructive/10"
              onClick={onDelete}
            >
              <Trash2 className="w-3.5 h-3.5 mr-1" />
              Delete
            </Button>
          )}
        </div>
      </div>
    </motion.div>
  )
}
