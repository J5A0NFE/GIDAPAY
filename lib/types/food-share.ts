/** Canonical category keys stored in Supabase (English). */
export type FoodCategory =
  | "Fruits & Vegetables"
  | "Bread & Bakery"
  | "Dairy Products"
  | "Canned & Dry"
  | "Other"

/**
 * İlan durumu (veritabanındaki `listings.status`).
 *  - available: aktif, rezerve edilebilir
 *  - reserved:  beklemede veya onaylı bir rezervasyonu var
 *  - delivered: teslim edildi (son durum)
 *  - cancelled: ilan sahibi yayından kaldırdı
 *  - expired:   son tüketim tarihi geçti
 * Geçiş kuralları `lib/utils/listing-status.ts` ve veritabanındaki
 * `listings_guard` tetikleyicisinde tanımlıdır.
 */
export type ListingStatus = "available" | "reserved" | "delivered" | "cancelled" | "expired"

/** Miktar birimleri (veritabanında `listings_unit_check` ile aynı liste). */
export type QuantityUnit = "kg" | "g" | "l" | "ml" | "piece" | "portion" | "pack"

/** Saklama koşulu (veritabanında `listings_storage_check` ile aynı liste). */
export type StorageCondition = "room" | "fridge" | "freezer"

/**
 * Arayüzde kullanılan ilan modeli (camelCase).
 * Veritabanındaki snake_case satır `lib/api/listings.ts > mapListingRow` ile
 * bu yapıya dönüştürülür.
 */
export interface Listing {
  id: string
  name: string
  description: string | null
  category: FoodCategory | string
  country: string
  city: string
  /** Son teslim / tüketim tarihi, "YYYY-MM-DD". */
  expiryDate: string
  status: ListingStatus
  createdAt: string
  updatedAt: string | null
  reservedAt: string | null
  reservedById: string | null
  deliveredAt: string | null
  /** Tahmini CO₂ tasarrufu (kg), ilan oluşturulurken hesaplanır. */
  carbonValue: number
  quantity: number | null
  unit: QuantityUnit | null
  storageConditions: StorageCondition | null
  ownerId: string
  ownerUsername: string | null
  /** ~100 m hassasiyete yuvarlanmış konum (veritabanı tetikleyicisi yapar). */
  lat: number | null
  lng: number | null
  photo: string | null
}

export interface Profile {
  id: string
  username: string
  score: number
  created_at?: string
}

/** İlan listesinin kapsamı: herkesin aktif ilanları / benim ilanlarım / rezerve ettiklerim. */
export type ListingScope = "" | "mine" | "reserved_by_me"

export type ListingSort = "newest" | "expiry" | "distance"

/**
 * Keşfet bölümündeki filtreler. Bu nesne değiştiğinde Supabase'e yeni bir
 * sorgu gönderilir (filtreleme sunucuda yapılır, tüm ilanlar indirilmez).
 */
export interface ListingFilters {
  search: string
  country: string
  city: string
  category: string
  status: "" | "available" | "reserved"
  scope: ListingScope
  /** Kullanıcı konumu biliniyorsa en fazla bu kadar km uzaklıktaki ilanlar. */
  maxDistanceKm: number | null
  sort: ListingSort
}

export interface ReviewWithProfile {
  rating: number
  comment: string | null
  created_at: string
  profiles: { username: string | null } | null
}

export interface MessageWithProfile {
  id: string
  content: string
  created_at: string
  sender_id: string
  receiver_id: string
  sender_username?: string | null
  profiles: { username: string | null } | null
}

/**
 * Rezervasyon durumu (veritabanındaki `reservations.status`).
 *  - pending:   alıcı talep etti, ilan sahibinin onayı bekleniyor
 *  - confirmed: ilan sahibi onayladı, teslimat bekleniyor
 *  - cancelled: iptal edildi / reddedildi
 *  - completed: iki taraf da teslimatı onayladı
 */
export type ReservationStatus = "pending" | "confirmed" | "cancelled" | "completed"

/** Rezervasyonlarım ve Profil sayfalarında kullanılan rezervasyon modeli. */
export interface Reservation {
  id: string
  listingId: string
  requesterId: string
  ownerId: string
  status: ReservationStatus
  note: string | null
  ownerConfirmedAt: string | null
  requesterConfirmedAt: string | null
  cancelledBy: string | null
  createdAt: string
  updatedAt: string
  completedAt: string | null
  requesterUsername: string | null
  ownerUsername: string | null
  /** İlanın özet bilgisi (ilan silinmişse null). */
  listing: Pick<
    Listing,
    "id" | "name" | "category" | "city" | "country" | "expiryDate" | "status" | "photo" | "quantity" | "unit"
  > | null
}

export type LocaleCode = "en" | "tr"
