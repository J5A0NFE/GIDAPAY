"use client"

import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react"
import { useLocale } from "@/contexts/locale-context"
import type { DeviceLocationState } from "@/hooks/use-device-location"
import { APPROXIMATE_ACCURACY_M, type GeoErrorCode } from "@/lib/geo/location"

const ERROR_KEY: Record<GeoErrorCode, string> = {
  unsupported: "geo.errUnsupported",
  insecure: "geo.errInsecure",
  denied: "geo.errDenied",
  unavailable: "geo.errUnavailable",
  timeout: "geo.errTimeout",
}

/**
 * Cihaz konumu isteğinin sonucunu kullanıcıya açıklar:
 * yükleniyor / hata nedeni ve çözümü / doğruluk (yaklaşık ise uyarı).
 */
export function GeoStatus({ state }: { state: DeviceLocationState }) {
  const { t } = useLocale()
  if (state.status === "idle") return null
  if (state.status === "locating") {
    return (
      <p className="text-xs text-muted-foreground flex items-center gap-1.5" role="status">
        <Loader2 className="w-3.5 h-3.5 animate-spin" /> {t("geo.locating")}
      </p>
    )
  }
  if (state.status === "error") {
    return (
      <p className="text-xs text-destructive flex items-start gap-1.5" role="alert">
        <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" /> {t(ERROR_KEY[state.error])}
      </p>
    )
  }
  const m = Math.round(state.fix.accuracyM)
  const approximate = state.fix.accuracyM > APPROXIMATE_ACCURACY_M
  return approximate ? (
    <p className="text-xs text-amber-700 dark:text-amber-400 flex items-start gap-1.5" role="status">
      <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" /> {t("geo.approximate", { m })}
    </p>
  ) : (
    <p className="text-xs text-primary flex items-center gap-1.5" role="status">
      <CheckCircle2 className="w-3.5 h-3.5" /> {t("geo.accurate", { m })}
    </p>
  )
}
