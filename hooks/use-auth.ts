"use client"

import { useCallback, useEffect, useState } from "react"
import type { User } from "@supabase/supabase-js"
import { supabase } from "@/lib/supabase"
import {
  LEGACY_PENDING_USERNAME_KEY,
  PENDING_USERNAME_KEY,
} from "@/lib/constants/food-share"
import { fetchProfile, upsertProfile } from "@/lib/api/profiles"
import type { Profile } from "@/lib/types/food-share"

export function useAuth() {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  const hydrateProfile = useCallback(async (uid: string) => {
    let p = await fetchProfile(uid)
    if (!p) {
      const pending =
        typeof window !== "undefined"
          ? localStorage.getItem(PENDING_USERNAME_KEY) ??
            localStorage.getItem(LEGACY_PENDING_USERNAME_KEY)
          : null
      const username =
        pending ||
        (await supabase.auth.getUser()).data.user?.email?.split("@")[0] ||
        "user_" + uid.slice(0, 6)
      const { error } = await upsertProfile(uid, username)
      if (!error && typeof window !== "undefined") {
        localStorage.removeItem(PENDING_USERNAME_KEY)
      }
      p = await fetchProfile(uid)
    }
    setProfile(p)
  }, [])

  useEffect(() => {
    let cancelled = false
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (cancelled) return
      setUser(session?.user ?? null)
      if (session?.user) {
        hydrateProfile(session.user.id).finally(() => {
          if (!cancelled) setLoading(false)
        })
      } else {
        setProfile(null)
        setLoading(false)
      }
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      if (session?.user) {
        setLoading(true)
        hydrateProfile(session.user.id).finally(() => setLoading(false))
      } else {
        setProfile(null)
        setLoading(false)
      }
    })

    return () => {
      cancelled = true
      subscription.unsubscribe()
    }
  }, [hydrateProfile])

  const signInWithPassword = (email: string, password: string) =>
    supabase.auth.signInWithPassword({ email, password })

  const signUp = (email: string, password: string, username: string) =>
    // Kullanıcı adı auth meta verisine yazılır; veritabanındaki
    // handle_new_user tetikleyicisi profili bu adla oluşturur.
    supabase.auth.signUp({ email, password, options: { data: { username } } }).then(async ({ data, error }) => {
      if (error) return { data, error }
      // E-posta doğrulaması açıksa session gelmez; o durumda profil yazımı
      // RLS'e takılır, tetikleyici zaten oluşturduğu için sorun değildir.
      if (data.session && data.user) {
        await upsertProfile(data.user.id, username)
      } else if (typeof window !== "undefined") {
        localStorage.setItem(PENDING_USERNAME_KEY, username)
      }
      return { data, error }
    })

  const signOut = () => supabase.auth.signOut()

  const signInWithGoogle = () =>
    supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: typeof window !== "undefined" ? window.location.href : undefined,
      },
    })

  const refreshProfile = useCallback(async () => {
    if (!user) return
    const p = await fetchProfile(user.id)
    setProfile(p)
  }, [user])

  return {
    user,
    profile,
    loading,
    signInWithPassword,
    signUp,
    signOut,
    signInWithGoogle,
    refreshProfile,
  }
}
