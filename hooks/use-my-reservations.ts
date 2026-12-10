"use client"

import { useCallback, useEffect, useState } from "react"
import { fetchMyReservations } from "@/lib/api/reservations"
import type { Reservation } from "@/lib/types/food-share"
import { useAuthContext } from "@/contexts/auth-context"
import { useFoodShare } from "@/contexts/food-share-context"

/**
 * Giriş yapan kullanıcının taraf olduğu rezervasyonları yükler.
 * Rezervasyonlarım ve Profilim sayfaları birlikte kullanır.
 * Başka bir yerde veri değiştiğinde (dataVersion artınca) yeniden yüklenir.
 */
export function useMyReservations() {
  const { user } = useAuthContext()
  const { dataVersion } = useFoodShare()
  const userId = user?.id ?? null
  const [reservations, setReservations] = useState<Reservation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    if (!userId) {
      setReservations([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      setReservations(await fetchMyReservations(userId))
    } catch (e) {
      console.error("fetchMyReservations", e)
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    void reload()
  }, [reload, dataVersion])

  return { reservations, loading, error, reload, userId }
}
