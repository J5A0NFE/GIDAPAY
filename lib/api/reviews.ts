import { supabase } from "@/lib/supabase"
import type { ReviewWithProfile } from "@/lib/types/food-share"

export async function fetchReviewsForListing(
  listingId: string
): Promise<ReviewWithProfile[]> {
  const { data, error } = await supabase
    .from("reviews")
    .select("rating, comment, created_at, profiles(username)")
    .eq("listing_id", listingId)
    .order("created_at", { ascending: false })
    .limit(10)

  if (error) {
    console.error("fetchReviewsForListing", error)
    return []
  }
  // Supabase tip çıkarımı ilişkiyi dizi olarak görür; gerçekte tek nesne döner.
  return (data ?? []) as unknown as ReviewWithProfile[]
}

export async function upsertReview(input: {
  listingId: string
  userId: string
  rating: number
  comment: string | null
}) {
  return supabase.from("reviews").upsert(
    {
      listing_id: input.listingId,
      user_id: input.userId,
      rating: input.rating,
      comment: input.comment,
    },
    { onConflict: "listing_id,user_id" }
  )
}
