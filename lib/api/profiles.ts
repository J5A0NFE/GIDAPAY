import { supabase } from "@/lib/supabase"
import type { AccountType, Profile } from "@/lib/types/food-share"

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle()
  if (error) console.error("fetchProfile", error.message)
  if (!data) return null
  return {
    id: data.id,
    username: data.username,
    score: data.score ?? 0,
    accountType: (data.account_type as AccountType) ?? "individual",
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

/** Hesap türünü değiştirir (bireysel / işletme / yardım kuruluşu). */
export async function updateAccountType(userId: string, accountType: AccountType) {
  const { error } = await supabase.from("profiles").update({ account_type: accountType }).eq("id", userId)
  if (error) throw new Error(error.message)
}

/** Bir kullanıcının tamamlanmış işlemlerden hesaplanan etki özeti (user_impact RPC). */
export interface UserImpact {
  donations: number
  pickups: number
  kgGiven: number
  kgReceived: number
  co2eGiven: number
  co2eReceived: number
  ratingAvg: number | null
  ratingCount: number
}

export async function fetchUserImpact(userId: string): Promise<UserImpact> {
  const { data, error } = await supabase.rpc("user_impact", { p_user: userId })
  if (error) throw new Error(error.message)
  const d = data as Record<string, number | string | null>
  const n = (v: number | string | null | undefined) => Number(v ?? 0)
  return {
    donations: n(d.donations),
    pickups: n(d.pickups),
    kgGiven: n(d.kg_given),
    kgReceived: n(d.kg_received),
    co2eGiven: n(d.co2e_given),
    co2eReceived: n(d.co2e_received),
    ratingAvg: d.rating_avg == null ? null : Number(d.rating_avg),
    ratingCount: n(d.rating_count),
  }
}

/** Kullanıcının kazandığı unvanlar (anahtar → kazanma zamanı). */
export async function fetchBadges(userId: string): Promise<Record<string, string>> {
  const { data, error } = await supabase.from("user_badges").select("badge_key, earned_at").eq("user_id", userId)
  if (error) throw new Error(error.message)
  return Object.fromEntries((data ?? []).map((b) => [b.badge_key as string, b.earned_at as string]))
}
