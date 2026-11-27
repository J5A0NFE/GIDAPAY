"use client"

import { useCallback } from "react"
import { useLocale } from "@/contexts/locale-context"
import { errorKeyFromMessage } from "@/lib/utils/listing-status"

/**
 * Yakalanan hatayı kullanıcıya gösterilecek metne çevirir.
 * Bilinen "GP_..." kodları çevrilir; bilinmeyen hatalarda orijinal mesaj
 * gösterilir ve konsola yazılır (hata sessizce yutulmaz).
 */
export function useErrorMessage() {
  const { t } = useLocale()
  return useCallback(
    (err: unknown): string => {
      const raw = err instanceof Error ? err.message : typeof err === "string" ? err : ""
      const key = errorKeyFromMessage(raw)
      if (key) return t(key)
      if (raw === "SIGN_IN_REQUIRED") return t("errors.authRequired")
      console.error(err)
      return raw || t("common.unknownError")
    },
    [t]
  )
}
