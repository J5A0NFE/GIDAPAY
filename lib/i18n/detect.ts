import type { LocaleCode } from "@/lib/types/food-share"
import { LOCALE_KEY, LEGACY_LOCALE_KEY } from "@/lib/constants/food-share"

export function detectBrowserLocale(): LocaleCode {
  if (typeof navigator === "undefined") return "en"
  const lang = navigator.language.toLowerCase()
  return lang.startsWith("tr") ? "tr" : "en"
}

export function readStoredLocale(): LocaleCode | null {
  if (typeof window === "undefined") return null
  const stored = localStorage.getItem(LOCALE_KEY) as LocaleCode | null
  if (stored === "tr" || stored === "en") return stored
  const legacy = localStorage.getItem(LEGACY_LOCALE_KEY) as LocaleCode | null
  if (legacy === "tr" || legacy === "en") {
    localStorage.setItem(LOCALE_KEY, legacy)
    localStorage.removeItem(LEGACY_LOCALE_KEY)
    return legacy
  }
  return null
}

export function resolveInitialLocale(): LocaleCode {
  return readStoredLocale() ?? detectBrowserLocale()
}

export function storeLocale(locale: LocaleCode) {
  if (typeof window === "undefined") return
  localStorage.setItem(LOCALE_KEY, locale)
}

export function dateLocale(locale: LocaleCode): string {
  return locale === "tr" ? "tr-TR" : "en-GB"
}
