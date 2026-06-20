import type { LocaleCode } from "@/lib/types/food-share"
import { en, type Messages } from "./en"
import { tr } from "./tr"

const catalogs: Record<LocaleCode, Messages> = { en, tr }

export type TranslationKey = {
  [K in keyof Messages]: Messages[K] extends string
    ? K
    : Messages[K] extends Record<string, string>
      ? `${K & string}.${keyof Messages[K] & string}`
      : never
}[keyof Messages]

function getByPath(obj: Messages, path: string): string | undefined {
  const parts = path.split(".")
  let cur: unknown = obj
  for (const p of parts) {
    if (cur == null || typeof cur !== "object") return undefined
    cur = (cur as Record<string, unknown>)[p]
  }
  return typeof cur === "string" ? cur : undefined
}

export function translate(
  locale: LocaleCode,
  key: string,
  params?: Record<string, string | number>
): string {
  const raw = getByPath(catalogs[locale], key) ?? getByPath(catalogs.en, key) ?? key
  if (!params) return raw
  return Object.entries(params).reduce(
    (s, [k, v]) => s.replaceAll(`{${k}}`, String(v)),
    raw
  )
}

export function categoryLabel(locale: LocaleCode, key: string): string {
  const cats = catalogs[locale].categories as Record<string, string>
  return cats[key] ?? key
}

export { en, tr, catalogs }
