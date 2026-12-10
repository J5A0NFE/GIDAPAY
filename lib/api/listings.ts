/**
 * İlan (listings) tablosu ile ilgili tüm Supabase işlemleri.
 *
 * Yetki notu: Bu dosyadaki sorgular "anon" anahtarla çalışır. Kimin neyi
 * okuyup yazabileceğine RLS politikaları ve `listings_guard` tetikleyicisi
 * karar verir; buradaki `.eq("owner_id", ...)` gibi koşullar yalnızca
 * sorguyu daraltır, güvenlik sağlamaz.
 */
import { supabase } from "@/lib/supabase"
import type {
  Listing,
  ListingFilters,
  ListingStatus,
  QuantityUnit,
  StorageCondition,
} from "@/lib/types/food-share"
import { todayStr } from "@/lib/utils/food-share"
import { boundingBox, pageRange, sanitizeSearch } from "@/lib/utils/listing-query"

/** Veritabanı satırının ham hâli (snake_case). */
export interface ListingRow {
  id: string
  name: string
  description: string | null
  category: string
  country: string
  city: string
  neighborhood: string | null
  expiry_date: string
  status: ListingStatus
  created_at: string
  updated_at: string | null
  reserved_at: string | null
  reserved_by_id: string | null
  delivered_at: string | null
  carbon_value: number | string | null
  food_type: string | null
  weight_kg: number | string | null
  estimated_value_try: number | string | null
  quantity: number | string | null
  unit: QuantityUnit | null
  storage_conditions: StorageCondition | null
  owner_id: string
  owner_username: string | null
  lat: number | string | null
  lng: number | string | null
  photo_url: string | null
}

/** snake_case satırı arayüz modeline çevirir. numeric sütunlar string gelebilir. */
export function mapListingRow(r: ListingRow): Listing {
  return {
    id: r.id,
    name: r.name,
    description: r.description ?? null,
    category: r.category,
    country: r.country,
    city: r.city,
    neighborhood: r.neighborhood ?? null,
    expiryDate: r.expiry_date,
    status: r.status,
    createdAt: r.created_at,
    updatedAt: r.updated_at ?? null,
    reservedAt: r.reserved_at ?? null,
    reservedById: r.reserved_by_id ?? null,
    deliveredAt: r.delivered_at ?? null,
    carbonValue: Number(r.carbon_value ?? 0),
    foodType: r.food_type ?? null,
    weightKg: r.weight_kg != null ? Number(r.weight_kg) : null,
    estimatedValueTry: r.estimated_value_try != null ? Number(r.estimated_value_try) : null,
    quantity: r.quantity != null ? Number(r.quantity) : null,
    unit: r.unit ?? null,
    storageConditions: r.storage_conditions ?? null,
    ownerId: r.owner_id,
    ownerUsername: r.owner_username ?? null,
    lat: r.lat != null ? Number(r.lat) : null,
    lng: r.lng != null ? Number(r.lng) : null,
    photo: r.photo_url ?? null,
  }
}

export const LISTINGS_PAGE_SIZE = 12

export interface ListingsPageQuery {
  filters: ListingFilters
  page: number
  pageSize?: number
  /** "Benim ilanlarım" / "Rezerve ettiklerim" kapsamları için gerekli. */
  userId: string | null
  /** Mesafe filtresi için kullanıcı konumu. */
  userCoords: { lat: number; lng: number } | null
}

export interface ListingsPage {
  rows: Listing[]
  hasMore: boolean
}

/**
 * Filtrelenmiş ve sayfalanmış ilan listesi.
 *
 * Akış:
 *  1. Kapsama göre temel koşul (herkese açık: aktif + rezerve ve tarihi geçmemiş;
 *     "mine": kullanıcının tüm ilanları; "reserved_by_me": rezerve ettikleri).
 *  2. Kategori / ülke / şehir / durum / arama filtreleri SQL'de uygulanır.
 *  3. Mesafe filtresi bir sınırlayıcı kutu (bounding box) ile uygulanır.
 *  4. `range` ile yalnızca bir sayfa (+1 kayıt) çekilir.
 */
export async function fetchListingsPage(q: ListingsPageQuery): Promise<ListingsPage> {
  const { filters, page, userId, userCoords } = q
  const pageSize = q.pageSize ?? LISTINGS_PAGE_SIZE
  let query = supabase.from("listings").select("*")

  if (filters.scope === "mine" && userId) {
    query = query.eq("owner_id", userId)
  } else if (filters.scope === "reserved_by_me" && userId) {
    query = query.eq("reserved_by_id", userId)
  } else {
    query = query.in("status", ["available", "reserved"]).gte("expiry_date", todayStr())
  }

  if (filters.status) query = query.eq("status", filters.status)
  if (filters.category) query = query.eq("category", filters.category)
  if (filters.country) query = query.eq("country", filters.country)
  if (filters.city) query = query.eq("city", filters.city)

  const search = sanitizeSearch(filters.search)
  if (search) {
    query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%`)
  }

  if (filters.maxDistanceKm && userCoords) {
    const box = boundingBox(userCoords.lat, userCoords.lng, filters.maxDistanceKm)
    query = query
      .gte("lat", box.minLat)
      .lte("lat", box.maxLat)
      .gte("lng", box.minLng)
      .lte("lng", box.maxLng)
  }

  if (filters.sort === "expiry") {
    query = query.order("expiry_date", { ascending: true }).order("created_at", { ascending: false })
  } else {
    // "distance" sıralaması yüklenen kayıtlar üzerinde istemcide yapılır.
    query = query.order("created_at", { ascending: false })
  }

  const { from, to } = pageRange(page, pageSize)
  const { data, error } = await query.range(from, to)
  if (error) throw new Error(error.message)

  const rows = (data ?? []) as ListingRow[]
  return {
    rows: rows.slice(0, pageSize).map(mapListingRow),
    hasMore: rows.length > pageSize,
  }
}

/** Tek ilan (detay sayfası). Bulunamazsa null. */
export async function fetchListingById(id: string): Promise<Listing | null> {
  const { data, error } = await supabase.from("listings").select("*").eq("id", id).maybeSingle()
  if (error) throw new Error(error.message)
  return data ? mapListingRow(data as ListingRow) : null
}

/** Kullanıcının tüm ilanları (profil sayfası, ilan geçmişi). */
export async function fetchListingsByOwner(ownerId: string): Promise<Listing[]> {
  const { data, error } = await supabase
    .from("listings")
    .select("*")
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: false })
    .limit(200)
  if (error) throw new Error(error.message)
  return ((data ?? []) as ListingRow[]).map(mapListingRow)
}

/** İlan formunda kullanıcının girebildiği alanlar. */
export interface ListingFormFields {
  name: string
  description: string | null
  category: string
  quantity: number | null
  unit: QuantityUnit | null
  storageConditions: StorageCondition | null
  expiryDate: string
  foodType: string | null
  weightKg: number | null
  estimatedValueTry: number | null
}

export interface InsertListingInput extends ListingFormFields {
  id: string
  country: string
  city: string
  neighborhood: string | null
  ownerId: string
  lat: number | null
  lng: number | null
  photoUrl: string | null
}

/**
 * Yeni ilan kaydı. status, created_at, owner_username ve CO₂ tahmini
 * (carbon_value) veritabanı tetikleyicileri tarafından atanır.
 */
export async function insertListing(row: InsertListingInput) {
  return supabase.from("listings").insert({
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category,
    country: row.country,
    city: row.city,
    neighborhood: row.neighborhood,
    expiry_date: row.expiryDate,
    quantity: row.quantity,
    unit: row.unit,
    storage_conditions: row.storageConditions,
    food_type: row.foodType,
    weight_kg: row.weightKg,
    estimated_value_try: row.estimatedValueTry,
    owner_id: row.ownerId,
    lat: row.lat,
    lng: row.lng,
    photo_url: row.photoUrl,
  })
}

/** İlan sahibinin düzenleyebildiği alanları günceller. */
export async function updateListingFields(
  id: string,
  fields: ListingFormFields
) {
  const { data, error } = await supabase
    .from("listings")
    .update({
      name: fields.name,
      description: fields.description,
      category: fields.category,
      quantity: fields.quantity,
      unit: fields.unit,
      storage_conditions: fields.storageConditions,
      expiry_date: fields.expiryDate,
      food_type: fields.foodType,
      weight_kg: fields.weightKg,
      estimated_value_try: fields.estimatedValueTry,
    })
    .eq("id", id)
    .select("id")
  if (error) throw new Error(error.message)
  // RLS engellerse Supabase hata değil boş sonuç döner; bunu açıkça bildir.
  if (!data || data.length === 0) throw new Error("GP_FORBIDDEN")
}

/** Yayından kaldır (cancelled) veya yeniden yayınla (available). */
export async function setListingStatus(id: string, status: "available" | "cancelled") {
  const { data, error } = await supabase.from("listings").update({ status }).eq("id", id).select("id")
  if (error) throw new Error(error.message)
  if (!data || data.length === 0) throw new Error("GP_FORBIDDEN")
}

export async function deleteListingAsOwner(id: string, ownerId: string) {
  const { data, error } = await supabase
    .from("listings")
    .delete()
    .eq("id", id)
    .eq("owner_id", ownerId)
    .select("id")
  if (error) throw new Error(error.message)
  if (!data || data.length === 0) throw new Error("GP_LISTING_LOCKED")
}

/** Yönetici silme işlemi. Yetki veritabanındaki `app_admins` tablosundan gelir. */
export async function deleteListingAdmin(id: string) {
  const { data, error } = await supabase.from("listings").delete().eq("id", id).select("id")
  if (error) return { error }
  if (!data || data.length === 0) return { error: { message: "GP_FORBIDDEN" } }
  return { error: null }
}

export async function fetchAdminListingsPreview() {
  return supabase
    .from("listings")
    .select("id, name, owner_username, status, created_at")
    .order("created_at", { ascending: false })
    .limit(50)
}

/**
 * Ana sayfa istatistikleri (get_public_stats RPC). Etki rakamları yalnızca
 * TAMAMLANMIŞ işlemlerin, tamamlandıkları andaki kayıtlarından toplanır.
 */
export interface PublicStats {
  completedCount: number
  rescuedKg: number
  co2eKg: number
  valueTry: number
  /** Değer beyan edilmiş tamamlanmış işlem sayısı (değer toplamının kapsamı). */
  valueCount: number
  businessCount: number
  charityCount: number
  activeListings: number
  topUsers: { username: string; score: number }[]
}

interface PublicStatsRow {
  completed_count: number
  rescued_kg: number | string
  co2e_kg: number | string
  value_try: number | string
  value_count: number
  business_count: number
  charity_count: number
  active_listings: number
  top_users: { username: string; score: number }[] | null
}

export async function fetchPublicStats(): Promise<PublicStats> {
  const { data, error } = await supabase.rpc("get_public_stats")
  if (error) throw new Error(error.message)
  const s = data as PublicStatsRow
  return {
    completedCount: Number(s.completed_count ?? 0),
    rescuedKg: Number(s.rescued_kg ?? 0),
    co2eKg: Number(s.co2e_kg ?? 0),
    valueTry: Number(s.value_try ?? 0),
    valueCount: Number(s.value_count ?? 0),
    businessCount: Number(s.business_count ?? 0),
    charityCount: Number(s.charity_count ?? 0),
    activeListings: Number(s.active_listings ?? 0),
    topUsers: s.top_users ?? [],
  }
}
