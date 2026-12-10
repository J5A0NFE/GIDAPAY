/**
 * Mahalle bazlı listeleme: bir mahalledeki farklı kişi ve işletmelerin aktif
 * ilanlarını tek ekranda göstermek için sorgular.
 */
import { supabase } from "@/lib/supabase"
import type { AccountType, Listing } from "@/lib/types/food-share"
import { mapListingRow, type ListingRow } from "@/lib/api/listings"
import { todayStr } from "@/lib/utils/food-share"

export interface CityOption {
  country: string
  city: string
  activeCount: number
}

export async function fetchCitiesWithListings(): Promise<CityOption[]> {
  const { data, error } = await supabase.rpc("cities_with_listings")
  if (error) throw new Error(error.message)
  return ((data ?? []) as { country: string; city: string; active_count: number }[]).map((r) => ({
    country: r.country,
    city: r.city,
    activeCount: Number(r.active_count),
  }))
}

export interface NeighborhoodSummary {
  neighborhood: string
  activeCount: number
  ownerCount: number
  businessCount: number
}

export async function fetchNeighborhoods(city: string): Promise<NeighborhoodSummary[]> {
  const { data, error } = await supabase.rpc("neighborhood_overview", { p_city: city })
  if (error) throw new Error(error.message)
  return (
    (data ?? []) as { neighborhood: string; active_count: number; owner_count: number; business_count: number }[]
  ).map((r) => ({
    neighborhood: r.neighborhood,
    activeCount: Number(r.active_count),
    ownerCount: Number(r.owner_count),
    businessCount: Number(r.business_count),
  }))
}

/** Mahalledeki ilan + ilan sahibinin hesap türü (işletme / kuruluş etiketi için). */
export type NeighborhoodListing = Listing & { ownerAccountType: AccountType }

/**
 * Bir mahalledeki aktif ilanlar (son tüketim tarihi yakın olan önce).
 * Ekranda ilan sahibine göre gruplanır.
 */
export async function fetchNeighborhoodListings(city: string, neighborhood: string): Promise<NeighborhoodListing[]> {
  const { data, error } = await supabase
    .from("listings")
    .select("*, owner:profiles!listings_owner_id_fkey(account_type, username)")
    .eq("city", city)
    .eq("neighborhood", neighborhood)
    .eq("status", "available")
    .gte("expiry_date", todayStr())
    .order("expiry_date", { ascending: true })
    .limit(200)
  if (error) throw new Error(error.message)
  return ((data ?? []) as (ListingRow & { owner: { account_type: AccountType; username: string | null } | null })[]).map(
    (r) => ({
      ...mapListingRow(r),
      // Güncel kullanıcı adı profilden (ilandaki kopya eski kalmış olabilir).
      ownerUsername: r.owner?.username ?? r.owner_username,
      ownerAccountType: r.owner?.account_type ?? "individual",
    })
  )
}
