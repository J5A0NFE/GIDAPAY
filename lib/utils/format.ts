/** Sayı biçimlendirme yardımcıları (ana sayfa, profil ve istatistiklerde ortak). */

/** kg değerini okunur biçimde verir: 1234.5 → "1.234,5" (tr) */
export function formatKg(value: number, locale = "tr-TR"): string {
  const digits = value >= 100 ? 0 : value >= 10 ? 1 : 2
  return value.toLocaleString(locale, { maximumFractionDigits: digits })
}

/** Türk lirası: 1234 → "₺1.234" */
export function formatTry(value: number, locale = "tr-TR"): string {
  return value.toLocaleString(locale, { style: "currency", currency: "TRY", maximumFractionDigits: 0 })
}
