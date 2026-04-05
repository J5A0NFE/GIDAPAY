import { supabase } from "@/lib/supabase"
import type { Profile } from "@/lib/types/food-share"

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle()
  if (!data) return null
  return {
    id: data.id,
    username: data.username,
    score: data.score ?? 0,
    created_at: data.created_at,
  }
}

export async function upsertProfile(userId: string, username: string, score = 0) {
  return supabase.from("profiles").upsert(
    { id: userId, username, score },
    { onConflict: "id" }
  )
}

export async function incrementUserScore(userId: string, delta = 10) {
  const { data } = await supabase.from("profiles").select("score").eq("id", userId).maybeSingle()
  const next = ((data?.score as number) ?? 0) + delta
  const { error } = await supabase.from("profiles").update({ score: next }).eq("id", userId)
  return { error, score: next }
}

export async function fetchTopUsers(limit = 5) {
  const { data } = await supabase
    .from("profiles")
    .select("username, score")
    .order("score", { ascending: false })
    .limit(limit)
  return data ?? []
}

export async function fetchAdminUsersPreview() {
  return supabase
    .from("profiles")
    .select("username, score, created_at")
    .order("score", { ascending: false })
    .limit(20)
}
