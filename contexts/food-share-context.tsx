"use client"

/**
 * GıdaPay'in ortak veri katmanı (React Context).
 *
 * Neyi tutar?
 *  - Keşfet bölümünün filtreleri ve o filtrelerle Supabase'ten çekilen
 *    ilan sayfaları (liste ve harita AYNI diziyi kullanır, böylece uyumludur).
 *  - Ana sayfa istatistikleri (tek bir RPC çağrısı).
 *  - Kullanıcı konumu ve harita/form arasında paylaşılan seçili konum.
 *  - İlan oluşturma, düzenleme, silme ve rezervasyon işlemleri.
 *
 * Neden sunucu tarafı filtreleme?
 *  Eski sürüm bütün ilanları tarayıcıya indirip orada filtreliyordu. İlan
 *  sayısı arttıkça bu yavaşlar. Artık her filtre değişikliğinde yalnızca
 *  ilgili sayfa (12 ilan) istenir; "Daha fazla" ile sonraki sayfa eklenir.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import {
  deleteListingAsOwner,
  fetchListingsPage,
  fetchPublicStats,
  insertListing,
  setListingStatus,
  updateListingFields,
  type ListingFormFields,
  type PublicStats,
} from "@/lib/api/listings"
import { reserveListing } from "@/lib/api/reservations"
import { removeListingPhotoByPublicUrl, uploadListingPhoto } from "@/lib/api/storage"
import type { Listing, ListingFilters } from "@/lib/types/food-share"
import { calculateFoodCo2Kg, formatCo2Kg } from "@/lib/emissions/food-co2"
import { haversineKm, newListingId } from "@/lib/utils/food-share"
import { useAuthContext } from "@/contexts/auth-context"

/** İlan oluşturma formundan gelen veri. */
export interface NewListingInput extends ListingFormFields {
  country: string
  city: string
  lat: number | null
  lng: number | null
  photoDataUrl: string | null
  /** CO₂ tahmini için ağırlık (kg). */
  weightKg: number
}

interface FoodShareContextValue {
  /** Şu ana kadar yüklenen ilan sayfaları (filtrelenmiş, gerekirse mesafeye göre sıralı). */
  listings: Listing[]
  loading: boolean
  loadingMore: boolean
  hasMore: boolean
  error: string | null
  loadMore: () => Promise<void>
  refreshListings: () => Promise<void>
  filters: ListingFilters
  setFilters: (f: ListingFilters | ((prev: ListingFilters) => ListingFilters)) => void
  resetFilters: () => void
  userLat: number | null
  userLng: number | null
  setUserCoords: (lat: number | null, lng: number | null) => void
  /** Map click / drag for "add listing" form (shared with MapSection). */
  pickedLocation: { lat: number; lng: number } | null
  setPickedLocation: (v: { lat: number; lng: number } | null) => void
  /** Listede "Haritada göster" denilen ilan; harita bu ilana odaklanır. */
  focusedListingId: string | null
  focusListing: (id: string | null) => void
  addListing: (input: NewListingInput) => Promise<{ photoFailed: boolean }>
  updateListing: (id: string, fields: ListingFormFields & { weightKg: number }) => Promise<void>
  changeListingStatus: (id: string, status: "available" | "cancelled") => Promise<void>
  reserveListingById: (id: string, note?: string | null) => Promise<void>
  deleteListing: (listing: Listing) => Promise<void>
  /** İstatistikler değiştiğinde artar; profil/rezervasyon sayfaları yeniden yükleme için dinler. */
  dataVersion: number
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
  cityStats: PublicStats["cities"]
}

export const defaultFilters: ListingFilters = {
  search: "",
  country: "",
  city: "",
  category: "",
  status: "",
  scope: "",
  maxDistanceKm: null,
  sort: "newest",
}

const emptyStats: PublicStats = {
  total: 0,
  active: 0,
  rescued: 0,
  delivered: 0,
  co2Kg: 0,
  topCategory: null,
  cities: [],
}

const FoodShareContext = createContext<FoodShareContextValue | null>(null)

export function FoodShareProvider({ children }: { children: ReactNode }) {
  const { user, refreshProfile } = useAuthContext()
  const userId = user?.id ?? null

  // Ham sayfa sonuçları; mesafe sıralaması aşağıda useMemo ile uygulanır.
  const [rawListings, setRawListings] = useState<Listing[]>([])
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [filters, setFilters] = useState<ListingFilters>(defaultFilters)
  const [publicStats, setPublicStats] = useState<PublicStats>(emptyStats)
  const [dataVersion, setDataVersion] = useState(0)
  const [userLat, setUserLat] = useState<number | null>(null)
  const [userLng, setUserLng] = useState<number | null>(null)
  const [pickedLocation, setPickedLocation] = useState<{ lat: number; lng: number } | null>(null)
  const [focusedListingId, setFocusedListingId] = useState<string | null>(null)

  // Arama kutusuna her tuş basışında sorgu atmamak için arama metni 300 ms
  // geciktirilerek (debounce) sorguya yansıtılır.
  const [debouncedSearch, setDebouncedSearch] = useState("")
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(filters.search), 300)
    return () => window.clearTimeout(timer)
  }, [filters.search])

  // Sorguda kullanılan filtreler (arama metni gecikmeli hâli).
  const queryFilters = useMemo(
    () => ({ ...filters, search: debouncedSearch }),
    [filters, debouncedSearch]
  )
  const userCoords = useMemo(
    () => (userLat != null && userLng != null ? { lat: userLat, lng: userLng } : null),
    [userLat, userLng]
  )

  // Yarış durumu koruması: filtre hızlı değişirse eski sorgunun cevabı yeni
  // sonucun üzerine yazılmasın diye her sorguya artan bir numara verilir.
  const requestSeq = useRef(0)

  const loadFirstPage = useCallback(async () => {
    const seq = ++requestSeq.current
    setLoading(true)
    setError(null)
    try {
      const res = await fetchListingsPage({ filters: queryFilters, page: 0, userId, userCoords })
      if (seq !== requestSeq.current) return
      setRawListings(res.rows)
      setHasMore(res.hasMore)
      setPage(0)
    } catch (e) {
      if (seq !== requestSeq.current) return
      console.error("fetchListingsPage", e)
      setError(e instanceof Error ? e.message : String(e))
      setRawListings([])
      setHasMore(false)
    } finally {
      if (seq === requestSeq.current) setLoading(false)
    }
  }, [queryFilters, userId, userCoords])

  const loadStats = useCallback(async () => {
    try {
      setPublicStats(await fetchPublicStats())
    } catch (e) {
      // İstatistik hatası sayfanın geri kalanını bozmamalı; konsola yazılır.
      console.error("fetchPublicStats", e)
    }
  }, [])

  useEffect(() => {
    void loadFirstPage()
  }, [loadFirstPage])

  useEffect(() => {
    void loadStats()
  }, [loadStats])

  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMore) return
    const seq = requestSeq.current
    setLoadingMore(true)
    try {
      const next = page + 1
      const res = await fetchListingsPage({ filters: queryFilters, page: next, userId, userCoords })
      if (seq !== requestSeq.current) return
      // Aynı ilan iki sayfada görünürse (araya yeni ilan girdiyse) tekrar ekleme.
      setRawListings((prev) => {
        const seen = new Set(prev.map((l) => l.id))
        return [...prev, ...res.rows.filter((l) => !seen.has(l.id))]
      })
      setHasMore(res.hasMore)
      setPage(next)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoadingMore(false)
    }
  }, [hasMore, loadingMore, page, queryFilters, userId, userCoords])

  /** Bir değişiklikten sonra listeyi, istatistikleri ve profili tazeler. */
  const refreshAll = useCallback(async () => {
    await Promise.all([loadFirstPage(), loadStats(), refreshProfile()])
    setDataVersion((v) => v + 1)
  }, [loadFirstPage, loadStats, refreshProfile])

  const setUserCoords = useCallback((lat: number | null, lng: number | null) => {
    setUserLat(lat)
    setUserLng(lng)
  }, [])

  const resetFilters = useCallback(() => setFilters(defaultFilters), [])

  // Mesafe hem filtre (bounding box, sunucuda) hem sıralama (burada) için
  // kullanılır. Kutu köşelerindeki fazlalıklar burada kesin mesafeyle elenir.
  const listings = useMemo(() => {
    if (!userCoords) return rawListings
    const withDist = rawListings.map((l) => ({
      l,
      d: l.lat != null && l.lng != null ? haversineKm(userCoords.lat, userCoords.lng, l.lat, l.lng) : Infinity,
    }))
    const filtered = filters.maxDistanceKm
      ? withDist.filter((x) => x.d <= (filters.maxDistanceKm as number))
      : withDist
    if (filters.sort === "distance") filtered.sort((a, b) => a.d - b.d)
    return filtered.map((x) => x.l)
  }, [rawListings, userCoords, filters.maxDistanceKm, filters.sort])

  const addListing = useCallback(
    async (input: NewListingInput) => {
      if (!userId) throw new Error("SIGN_IN_REQUIRED")
      const id = newListingId()
      let photoUrl: string | null = null
      let photoFailed = false
      if (input.photoDataUrl?.startsWith("data:")) {
        photoUrl = await uploadListingPhoto(userId, id, input.photoDataUrl)
        photoFailed = photoUrl == null
      }
      const { error: insErr } = await insertListing({
        id,
        name: input.name,
        description: input.description,
        category: input.category,
        quantity: input.quantity,
        unit: input.unit,
        storageConditions: input.storageConditions,
        expiryDate: input.expiryDate,
        country: input.country,
        city: input.city,
        carbonValue: calculateFoodCo2Kg(input.category, input.weightKg),
        ownerId: userId,
        lat: input.lat,
        lng: input.lng,
        photoUrl,
      })
      if (insErr) {
        // İlan kaydedilemediyse yüklenen fotoğrafı da geri al (yetim dosya kalmasın).
        if (photoUrl) await removeListingPhotoByPublicUrl(photoUrl)
        throw new Error(insErr.message)
      }
      await refreshAll()
      return { photoFailed }
    },
    [userId, refreshAll]
  )

  const updateListing = useCallback(
    async (id: string, fields: ListingFormFields & { weightKg: number }) => {
      const { weightKg, ...rest } = fields
      await updateListingFields(id, {
        ...rest,
        carbonValue: calculateFoodCo2Kg(rest.category, weightKg),
      })
      await refreshAll()
    },
    [refreshAll]
  )

  const changeListingStatus = useCallback(
    async (id: string, status: "available" | "cancelled") => {
      await setListingStatus(id, status)
      await refreshAll()
    },
    [refreshAll]
  )

  const reserveListingById = useCallback(
    async (id: string, note: string | null = null) => {
      if (!userId) throw new Error("GP_AUTH_REQUIRED")
      // Müsaitlik kontrolü ve kayıt veritabanında tek işlemde yapılır.
      await reserveListing(id, note)
      await refreshAll()
    },
    [userId, refreshAll]
  )

  const deleteListing = useCallback(
    async (listing: Listing) => {
      if (!userId) throw new Error("GP_AUTH_REQUIRED")
      await deleteListingAsOwner(listing.id, userId)
      // Fotoğraf, ilan başarıyla silindikten SONRA kaldırılır.
      if (listing.photo) await removeListingPhotoByPublicUrl(listing.photo)
      await refreshAll()
    },
    [userId, refreshAll]
  )

  const stats = useMemo(
    () => ({
      itemsSaved: publicStats.rescued,
      co2Kg: formatCo2Kg(publicStats.co2Kg),
      activeCount: publicStats.active,
    }),
    [publicStats]
  )

  const dashboard = useMemo(() => {
    const topCity = publicStats.cities[0]
    return {
      total: publicStats.total,
      rescuePct: publicStats.total ? Math.round((publicStats.rescued / publicStats.total) * 100) : 0,
      reservedCount: publicStats.rescued,
      co2: formatCo2Kg(publicStats.co2Kg),
      active: publicStats.active,
      topCategory: publicStats.topCategory,
      topCity: topCity ? { name: topCity.city, count: topCity.total } : null,
    }
  }, [publicStats])

  const value: FoodShareContextValue = {
    listings,
    loading,
    loadingMore,
    hasMore,
    error,
    loadMore,
    refreshListings: refreshAll,
    filters,
    setFilters,
    resetFilters,
    userLat,
    userLng,
    setUserCoords,
    pickedLocation,
    setPickedLocation,
    focusedListingId,
    focusListing: setFocusedListingId,
    addListing,
    updateListing,
    changeListingStatus,
    reserveListingById,
    deleteListing,
    dataVersion,
    stats,
    dashboard,
    cityStats: publicStats.cities,
  }

  return <FoodShareContext.Provider value={value}>{children}</FoodShareContext.Provider>
}

export function useFoodShare() {
  const ctx = useContext(FoodShareContext)
  if (!ctx) throw new Error("useFoodShare must be used within FoodShareProvider")
  return ctx
}
