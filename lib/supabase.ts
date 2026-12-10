import { createClient } from '@supabase/supabase-js'

/**
 * Tarayıcıda kullanılan tek Supabase istemcisi. Yalnızca herkese açık
 * "anon / publishable" anahtarı kullanır; yetki kontrolü veritabanındaki RLS
 * politikaları ve RPC fonksiyonlarıyla yapılır.
 *
 * Güvenlik: service_role anahtarı RLS'i atlar ve ASLA bu dosyada ya da
 * NEXT_PUBLIC_ ile başlayan bir değişkende kullanılmamalıdır. (Eski sürümdeki
 * kullanılmayan createServerSupabaseClient bu nedenle kaldırıldı.)
 */

/** Placeholders allow `next build` when env vars are not injected (set real values in `.env.local`). */
const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'https://placeholder.supabase.co'
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? 'public-anon-key'

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})
