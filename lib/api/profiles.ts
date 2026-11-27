import { supabase } from "@/lib/supabase"
import type { Profile } from "@/lib/types/food-share"

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle()
  if (error) console.error("fetchProfile", error.message)
  if (!data) return null
  return {
    id: data.id,
    username: data.username,
    score: data.score ?? 0,
    created_at: data.created_at,
  }
}

/**
 * Profil yoksa oluşturur (eski hesaplar için yedek yol; yeni hesaplarda profil
 * `handle_new_user` tetikleyicisiyle otomatik oluşur).
 * `score` gönderilmez: veritabanı istemcinin puan yazmasına izin vermez,
 * puan yalnızca teslimat tamamlanınca sunucuda artırılır.
 */
export async function upsertProfile(userId: string, username: string) {
  return supabase.from("profiles").upsert({ id: userId, username }, { onConflict: "id" })
}

/** Kullanıcı adı kuralı: 3–30 karakter, harf/rakam/alt çizgi. */
export const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,30}$/

/** Profil düzenleme: yalnızca kullanıcı adı değiştirilebilir. */
export async function updateUsername(userId: string, username: string) {
  const { error } = await supabase.from("profiles").update({ username }).eq("id", userId)
  if (error) throw new Error(error.message)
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
