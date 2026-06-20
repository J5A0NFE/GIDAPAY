"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import type { LocaleCode } from "@/lib/types/food-share"
import { translate, categoryLabel } from "@/lib/i18n"
import {
  dateLocale,
  resolveInitialLocale,
  storeLocale,
} from "@/lib/i18n/detect"

interface LocaleContextValue {
  locale: LocaleCode
  setLocale: (locale: LocaleCode) => void
  t: (key: string, params?: Record<string, string | number>) => string
  categoryLabel: (key: string) => string
  dateLocale: string
}

const LocaleContext = createContext<LocaleContextValue | null>(null)

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<LocaleCode>("en")
  const [ready, setReady] = useState(false)

  useEffect(() => {
    setLocaleState(resolveInitialLocale())
    setReady(true)
  }, [])

  useEffect(() => {
    if (!ready) return
    document.documentElement.lang = locale
    storeLocale(locale)
  }, [locale, ready])

  const setLocale = useCallback((next: LocaleCode) => {
    setLocaleState(next)
  }, [])

  const t = useCallback(
    (key: string, params?: Record<string, string | number>) =>
      translate(locale, key, params),
    [locale]
  )

  const catLabel = useCallback(
    (key: string) => categoryLabel(locale, key),
    [locale]
  )

  const value = useMemo(
    () => ({
      locale,
      setLocale,
      t,
      categoryLabel: catLabel,
      dateLocale: dateLocale(locale),
    }),
    [locale, setLocale, t, catLabel]
  )

  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  )
}

export function useLocale() {
  const ctx = useContext(LocaleContext)
  if (!ctx) throw new Error("useLocale must be used within LocaleProvider")
  return ctx
}
