import { supabase } from "@/lib/supabase"
import type { Listing } from "@/lib/types/food-share"
import { todayStr } from "@/lib/utils/food-share"

function mapRow(r: Record<string, unknown>): Listing {
  return {
    id: r.id as string,
    name: r.name as string,
    category: r.category as string,
    country: r.country as string,
    city: r.city as string,
    expiryDate: r.expiry_date as string,
    status: r.status as Listing["status"],
    createdAt: r.created_at as string,
    reservedAt: (r.reserved_at as string) ?? null,
    reservedById: (r.reserved_by_id as string) ?? null,
    carbonValue: Number(r.carbon_value ?? 0),
    ownerId: r.owner_id as string,
    ownerUsername: (r.owner_username as string) ?? null,
    lat: r.lat != null ? Number(r.lat) : null,
    lng: r.lng != null ? Number(r.lng) : null,
    photo: (r.photo_url as string) ?? null,
  }
}

export async function fetchActiveListings(): Promise<Listing[]> {
  const { data, error } = await supabase
    .from("listings")
    .select("*")
    .gte("expiry_date", todayStr())
    .order("created_at", { ascending: false })

  if (error) {
    console.error("fetchActiveListings", error)
    return []
  }
  return (data ?? []).map((r) => mapRow(r as Record<string, unknown>))
}

export interface InsertListingInput {
  id: string
  name: string
  category: string
  country: string
  city: string
  expiryDate: string
  carbonValue: number
  ownerId: string
  ownerUsername: string | null
  lat: number | null
  lng: number | null
  photoUrl: string | null
}

export async function insertListing(row: InsertListingInput) {
  return supabase.from("listings").insert({
    id: row.id,
    name: row.name,
    category: row.category,
    country: row.country,
    city: row.city,
    expiry_date: row.expiryDate,
    status: "available",
    created_at: new Date().toISOString(),
    carbon_value: row.carbonValue,
    owner_id: row.ownerId,
    owner_username: row.ownerUsername,
    lat: row.lat,
    lng: row.lng,
    photo_url: row.photoUrl,
  })
}

export async function reserveListing(id: string, reservedById: string) {
  const { data, error } = await supabase
    .from("listings")
    .update({
      status: "reserved",
      reserved_at: new Date().toISOString(),
      reserved_by_id: reservedById,
    })
    .eq("id", id)
    .eq("status", "available")
    .select()
  if (error) {
    console.error("reserveListing error:", error.message || error)
    return { error }
  }
  if (!data || data.length === 0) {
    return { error: { message: "Listing not found or already reserved" } }
  }
  return { data, error: null }
}

export async function deleteListingAsOwner(id: string, ownerId: string) {
  return supabase.from("listings").delete().eq("id", id).eq("owner_id", ownerId)
}

/** Admin bypass — uses RLS that allows admin or service; HTML used direct delete. */
export async function deleteListingAdmin(id: string) {
  return supabase.from("listings").delete().eq("id", id)
}

export async function fetchAdminListingsPreview() {
  return supabase
    .from("listings")
    .select("id, name, owner_username, status, created_at")
    .order("created_at", { ascending: false })
    .limit(50)
}
