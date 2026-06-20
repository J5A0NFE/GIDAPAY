/** Canonical category keys stored in Supabase (English). */
export type FoodCategory =
  | "Fruits & Vegetables"
  | "Bread & Bakery"
  | "Dairy Products"
  | "Canned & Dry"
  | "Other"

export type ListingStatus = "available" | "reserved"

/** Normalized listing for UI (camelCase). */
export interface Listing {
  id: string
  name: string
  category: FoodCategory | string
  country: string
  city: string
  expiryDate: string
  status: ListingStatus
  createdAt: string
  reservedAt: string | null
  reservedById: string | null
  carbonValue: number
  ownerId: string
  ownerUsername: string | null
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

export type ListingScope = "" | "mine" | "reserved_by_me"

export interface ListingFilters {
  search: string
  country: string
  city: string
  category: string
  status: "" | ListingStatus
  scope: ListingScope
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

export type LocaleCode = "en" | "tr"
