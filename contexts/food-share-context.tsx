"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import {
  deleteListingAsOwner,
  fetchActiveListings,
  insertListing,
  reserveListing,
  type InsertListingInput,
} from "@/lib/api/listings"
import { incrementUserScore } from "@/lib/api/profiles"
import { removeListingPhotoByPublicUrl, uploadListingPhoto } from "@/lib/api/storage"
import { supabase } from "@/lib/supabase"
import type { Listing, ListingFilters } from "@/lib/types/food-share"
import { calculateFoodCo2Kg } from "@/lib/emissions/food-co2"
import {
  co2TotalForListings,
  haversineKm,
  newListingId,
  todayStr,
} from "@/lib/utils/food-share"
import { useAuthContext } from "@/contexts/auth-context"

interface FoodShareContextValue {
  listings: Listing[]
  loading: boolean
  error: string | null
  refreshListings: () => Promise<void>
  filters: ListingFilters
  setFilters: (f: ListingFilters | ((prev: ListingFilters) => ListingFilters)) => void
  filteredListings: Listing[]
  userLat: number | null
  userLng: number | null
  setUserCoords: (lat: number | null, lng: number | null) => void
  /** Map click / drag for "add listing" form (shared with MapSection). */
  pickedLocation: { lat: number; lng: number } | null
  setPickedLocation: (v: { lat: number; lng: number } | null) => void
  addListing: (input: {
    name: string
    category: string
    country: string
    city: string
    expiryDate: string
    lat: number | null
    lng: number | null
    photoDataUrl: string | null
    weightKg: number
  }) => Promise<void>
  reserveListingById: (id: string) => Promise<void>
  deleteListingById: (id: string) => Promise<boolean>
  stats: {
    itemsSaved: number
    co2Kg: string
    activeCount: number
  }
  dashboard: {
    total: number
    rescuePct: number
    reservedCount: number
    co2: string
    active: number
    topCategory: { key: string; count: number } | null
    topCity: { name: string; count: number } | null
  }
}

const defaultFilters: ListingFilters = {
  search: "",
  country: "",
  city: "",
  category: "",
  status: "",
  scope: "",
}

const FoodShareContext = createContext<FoodShareContextValue | null>(null)

export function FoodShareProvider({ children }: { children: ReactNode }) {
  const { user, profile, refreshProfile } = useAuthContext()
  const [listings, setListings] = useState<Listing[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filters, setFilters] = useState<ListingFilters>(defaultFilters)
  const [userLat, setUserLat] = useState<number | null>(null)
  const [userLng, setUserLng] = useState<number | null>(null)
  const [pickedLocation, setPickedLocation] = useState<{
    lat: number
    lng: number
  } | null>(null)

  const setUserCoords = useCallback((lat: number | null, lng: number | null) => {
    setUserLat(lat)
    setUserLng(lng)
  }, [])

  const refreshListings = useCallback(async () => {
    setError(null)
    const data = await fetchActiveListings()
    setListings(data)
  }, [])

  useEffect(() => {
    let alive = true
    ;(async () => {
      setLoading(true)
      await refreshListings()
      if (alive) setLoading(false)
    })()
    return () => {
      alive = false
    }
  }, [refreshListings])

  const filteredListings = useMemo(() => {
    const q = filters.search.trim().toLowerCase()
    const t = todayStr()
    let rows = listings.filter((p) => {
      if (!p.expiryDate || p.expiryDate < t) return false
      if (filters.country && p.country !== filters.country) return false
      if (filters.city && p.city !== filters.city) return false
      if (filters.category && p.category !== filters.category) return false
      if (filters.status && p.status !== filters.status) return false
      if (filters.scope === "mine" && user?.id && p.ownerId !== user.id) return false
      if (
        filters.scope === "reserved_by_me" &&
        user?.id &&
        p.reservedById !== user.id
      )
        return false
      if (q && !p.name.toLowerCase().includes(q)) return false
      return true
    })
    if (userLat != null && userLng != null) {
      rows = [...rows].sort((a, b) => {
        const da =
          a.lat != null && a.lng != null
            ? haversineKm(userLat, userLng, a.lat, a.lng)
            : 9999
        const db =
          b.lat != null && b.lng != null
            ? haversineKm(userLat, userLng, b.lat, b.lng)
            : 9999
        return da - db
      })
    }
    return rows
  }, [listings, filters, userLat, userLng, user?.id])

  const stats = useMemo(() => {
    const t = todayStr()
    const valid = listings.filter((p) => p.expiryDate >= t)
    const reserved = valid.filter((p) => p.status === "reserved")
    const active = valid.filter((p) => p.status === "available")
    return {
      itemsSaved: reserved.length,
      co2Kg: co2TotalForListings(reserved),
      activeCount: active.length,
    }
  }, [listings])

  const dashboard = useMemo(() => {
    const t = todayStr()
    const all = listings.filter((p) => p.expiryDate >= t)
    const res = all.filter((p) => p.status === "reserved")
    const avail = all.filter((p) => p.status === "available")
    const pct = all.length ? Math.round((res.length / all.length) * 100) : 0
    const cc: Record<string, number> = {}
    const ci: Record<string, number> = {}
    all.forEach((p) => {
      cc[p.category] = (cc[p.category] || 0) + 1
      const k = p.city || "?"
      ci[k] = (ci[k] || 0) + 1
    })
    const tc = Object.entries(cc).sort((a, b) => b[1] - a[1])[0]
    const tci = Object.entries(ci).sort((a, b) => b[1] - a[1])[0]
    return {
      total: all.length,
      rescuePct: pct,
      reservedCount: res.length,
      co2: co2TotalForListings(res),
      active: avail.length,
      topCategory: tc ? { key: tc[0], count: tc[1] } : null,
      topCity: tci ? { name: tci[0], count: tci[1] } : null,
    }
  }, [listings])

  const addListing = useCallback(
    async (input: {
      name: string
      category: string
      country: string
      city: string
      expiryDate: string
      lat: number | null
      lng: number | null
      photoDataUrl: string | null
      weightKg: number
    }) => {
      const { data: sess } = await supabase.auth.getSession()
      if (!sess.session?.user) {
        throw new Error("SIGN_IN_REQUIRED")
      }
      const uid = sess.session.user.id
      const id = newListingId()
      let photoUrl: string | null = null
      if (input.photoDataUrl?.startsWith("data:")) {
        photoUrl = await uploadListingPhoto(id, input.photoDataUrl)
      }
      const row: InsertListingInput = {
        id,
        name: input.name,
        category: input.category,
        country: input.country,
        city: input.city,
        expiryDate: input.expiryDate,
        carbonValue: calculateFoodCo2Kg(input.category, input.weightKg),
        ownerId: uid,
        ownerUsername: profile?.username ?? sess.session.user.email?.split("@")[0] ?? null,
        lat: input.lat,
        lng: input.lng,
        photoUrl,
      }
      const { error: insErr } = await insertListing(row)
      if (insErr) throw insErr
      await incrementUserScore(uid)
      await refreshProfile()
      await refreshListings()
    },
    [profile?.username, refreshListings, refreshProfile]
  )

  const reserveListingById = useCallback(
    async (id: string) => {
      if (!user?.id) throw new Error("SIGN_IN_REQUIRED")
      const { error: uErr } = await reserveListing(id, user.id)
      if (uErr) throw uErr
      await incrementUserScore(user.id)
      await refreshProfile()
      await refreshListings()
    },
    [user?.id, refreshListings, refreshProfile]
  )

  const deleteListingById = useCallback(
    async (id: string) => {
      if (!user?.id) return false
      const item = listings.find((p) => p.id === id)
      if (item?.photo) await removeListingPhotoByPublicUrl(item.photo)
      const { error: dErr } = await deleteListingAsOwner(id, user.id)
      if (dErr) {
        console.error(dErr)
        return false
      }
      await refreshListings()
      return true
    },
    [user?.id, listings, refreshListings]
  )

  const value: FoodShareContextValue = {
    listings,
    loading,
    error,
    refreshListings,
    filters,
    setFilters,
    filteredListings,
    userLat,
    userLng,
    setUserCoords,
    pickedLocation,
    setPickedLocation,
    addListing,
    reserveListingById,
    deleteListingById,
    stats,
    dashboard,
  }

  return (
    <FoodShareContext.Provider value={value}>{children}</FoodShareContext.Provider>
  )
}

export function useFoodShare() {
  const ctx = useContext(FoodShareContext)
  if (!ctx) throw new Error("useFoodShare must be used within FoodShareProvider")
  return ctx
}
