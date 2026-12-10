"use client"

import { useCallback, useRef, useState } from "react"
import { getDeviceLocation, isGeoErrorCode, type GeoErrorCode, type GeoFix } from "@/lib/geo/location"

export type DeviceLocationState =
  | { status: "idle" }
  | { status: "locating" }
  | { status: "success"; fix: GeoFix }
  | { status: "error"; error: GeoErrorCode }

/**
 * Cihaz konumunu (GPS / tarayıcı) almak için ortak hook.
 * Durum her zaman "locating"ten çıkar (başarı ya da hata); arayüz takılı kalmaz.
 * Aynı anda iki istek başlatılırsa yalnızca sonuncusunun sonucu kullanılır.
 */
export function useDeviceLocation() {
  const [state, setState] = useState<DeviceLocationState>({ status: "idle" })
  const seq = useRef(0)

  const locate = useCallback(async (): Promise<GeoFix | null> => {
    const my = ++seq.current
    setState({ status: "locating" })
    try {
      const fix = await getDeviceLocation()
      if (my === seq.current) setState({ status: "success", fix })
      return fix
    } catch (e) {
      const error: GeoErrorCode = isGeoErrorCode(e) ? e : "unavailable"
      if (my === seq.current) setState({ status: "error", error })
      return null
    }
  }, [])

  const reset = useCallback(() => {
    seq.current++
    setState({ status: "idle" })
  }, [])

  return { state, locate, reset }
}
