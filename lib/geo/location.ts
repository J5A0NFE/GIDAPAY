/**
 * Konum yardımcıları (tarayıcı GPS'i, ters adres çözümleme, IP tahmini).
 *
 * Üç kaynak birbirinden AYRI tutulur ve kullanıcıya hangisinin kullanıldığı söylenir:
 *  - "gps":    navigator.geolocation. Telefonda gerçek GPS; GPS'i olmayan
 *              bilgisayarlarda tarayıcı Wi-Fi/IP ile TAHMİN eder (doğruluk
 *              değeri büyük gelir, kullanıcı uyarılır).
 *  - "manual": kullanıcının haritaya tıklayarak seçtiği nokta.
 *  - "ip":     yalnızca ülke/şehir önerisi içindir; ASLA koordinat olarak
 *              kullanılmaz (IP konumu çoğu zaman başka bir şehri gösterir).
 */
import { COUNTRIES } from "@/lib/constants/food-share"

export type LocationSource = "gps" | "manual"

export interface Coords {
  lat: number
  lng: number
}

export type GeoErrorCode =
  | "unsupported" // tarayıcıda konum API'si yok
  | "insecure" // sayfa https değil (tarayıcı konum izni vermez)
  | "denied" // kullanıcı izni reddetti
  | "unavailable" // cihaz konum bulamadı (ör. GPS/Wi-Fi konumu yok)
  | "timeout" // zaman aşımı

export interface GeoFix extends Coords {
  /** Metre cinsinden doğruluk yarıçapı (tarayıcının bildirdiği). */
  accuracyM: number
}

/** Bu değerden büyük doğrulukta konum "yaklaşık" sayılır ve kullanıcı uyarılır. */
export const APPROXIMATE_ACCURACY_M = 1000

function getPositionOnce(options: PositionOptions, hardTimeoutMs: number): Promise<GeoFix> {
  return new Promise((resolve, reject) => {
    // Bazı tarayıcılar izin penceresi kapatıldığında hiçbir callback çağırmaz;
    // bu zamanlayıcı sistemin "konum alınıyor…" durumunda takılı kalmasını önler.
    let settled = false
    const guard = window.setTimeout(() => {
      if (settled) return
      settled = true
      reject("timeout" satisfies GeoErrorCode)
    }, hardTimeoutMs)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (settled) return
        settled = true
        window.clearTimeout(guard)
        resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracyM: pos.coords.accuracy })
      },
      (err) => {
        if (settled) return
        settled = true
        window.clearTimeout(guard)
        const code: GeoErrorCode =
          err.code === err.PERMISSION_DENIED ? "denied" : err.code === err.TIMEOUT ? "timeout" : "unavailable"
        reject(code)
      },
      options
    )
  })
}

/**
 * Cihaz konumunu alır. Önce yüksek doğruluk (GPS) dener; GPS'i olmayan
 * cihazlarda bu genelde zaman aşımına uğrar ya da "unavailable" döner, o zaman
 * düşük doğrulukla (Wi-Fi / ağ tabanlı) bir kez daha dener.
 * Hata durumunda GeoErrorCode ile reddeder.
 */
export async function getDeviceLocation(): Promise<GeoFix> {
  if (typeof window === "undefined" || !("geolocation" in navigator)) throw "unsupported" satisfies GeoErrorCode
  if (!window.isSecureContext) throw "insecure" satisfies GeoErrorCode
  try {
    return await getPositionOnce({ enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }, 15000)
  } catch (code) {
    if (code === "denied") throw code
    return await getPositionOnce({ enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 }, 20000)
  }
}

export function isGeoErrorCode(v: unknown): v is GeoErrorCode {
  return v === "unsupported" || v === "insecure" || v === "denied" || v === "unavailable" || v === "timeout"
}

/** Karşılaştırma için: küçük harf, Türkçe/aksanlı harfler sadeleştirilmiş. */
export function normalizePlace(s: string): string {
  return s
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
}

/**
 * Ülke koduna göre uygulamadaki ülke anahtarı (COUNTRIES). Listede olmayan
 * ülkeler "Other" olur. Böylece "Türkiye" / "Turkey" farkı veriyi bölmez.
 */
const ISO_TO_COUNTRY: Record<string, string> = {
  tr: "Turkey", us: "United States", gb: "United Kingdom", de: "Germany", fr: "France",
  nl: "Netherlands", es: "Spain", it: "Italy", jp: "Japan", kr: "South Korea", in: "India",
  cn: "China", br: "Brazil", ca: "Canada", au: "Australia", mx: "Mexico", ar: "Argentina",
  za: "South Africa", ng: "Nigeria",
}

export function countryFromIso(code: string | null | undefined): string | null {
  if (!code) return null
  return ISO_TO_COUNTRY[code.toLowerCase()] ?? "Other"
}

/**
 * Şehir adını, listede varsa listedeki yazımla döndürür ("İstanbul" → "Istanbul").
 * Filtreler tam eşleşme ile çalıştığı için aynı şehrin iki farklı yazımı
 * olmaması önemlidir.
 */
export function canonicalCity(country: string, city: string): string {
  const n = normalizePlace(city)
  return (COUNTRIES[country] ?? []).find((c) => normalizePlace(c) === n) ?? city.trim()
}

export interface ReverseGeocodeResult {
  country: string | null
  city: string | null
  neighborhood: string | null
  /** Yalnızca ilan sahibine gösterilen kısa adres ipucu (kaydedilmez). */
  label: string
}

// Aynı noktayı tekrar sormamak için oturum içi önbellek (Nominatim kullanım
// politikası saniyede en fazla 1 istek ister).
const reverseCache = new Map<string, ReverseGeocodeResult>()

/**
 * Koordinatı OpenStreetMap Nominatim ile mahalle / şehir / ülkeye çevirir.
 * Hata olursa null döner (çağıran taraf formu elle doldurmaya izin verir).
 */
export async function reverseGeocode(c: Coords, signal?: AbortSignal): Promise<ReverseGeocodeResult | null> {
  const key = `${c.lat.toFixed(4)},${c.lng.toFixed(4)}`
  const cached = reverseCache.get(key)
  if (cached) return cached
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${c.lat}&lon=${c.lng}&format=jsonv2&zoom=16&addressdetails=1`,
      { headers: { "Accept-Language": "tr" }, signal }
    )
    if (!res.ok) return null
    const d = (await res.json()) as { address?: Record<string, string>; error?: string }
    if (d.error || !d.address) return null
    const a = d.address
    const country = countryFromIso(a.country_code)
    const rawCity = a.province || a.city || a.state || a.town || a.county || null
    const city = rawCity && country ? canonicalCity(country, rawCity) : rawCity
    const neighborhood = a.suburb || a.neighbourhood || a.quarter || a.village || a.city_district || null
    const label = [neighborhood, a.town || a.city_district || a.county, rawCity].filter(Boolean).join(", ")
    const out = { country, city, neighborhood, label }
    reverseCache.set(key, out)
    return out
  } catch {
    return null
  }
}

/**
 * IP'ye göre YAKLAŞIK ülke/şehir önerisi. Koordinat döndürmez: IP konumu
 * ilan konumu olarak kullanılmak için fazla hatalıdır.
 */
export async function guessCityFromIp(): Promise<{ country: string | null; city: string | null } | null> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 7000)
  try {
    const res = await fetch("https://ipapi.co/json/", { signal: controller.signal })
    if (!res.ok) return null
    const d = (await res.json()) as { error?: boolean; country_code?: string; city?: string }
    if (d.error) return null
    const country = countryFromIso(d.country_code)
    return { country, city: d.city && country ? canonicalCity(country, d.city) : d.city ?? null }
  } catch {
    return null
  } finally {
    window.clearTimeout(timer)
  }
}

/** Kullanıcı konumu tarayıcıda (yalnızca bu cihazda) ~100 m'ye yuvarlanarak hatırlanır. */
const USER_LOCATION_KEY = "gidapay_user_location"

export function loadStoredUserLocation(): (Coords & { source: LocationSource }) | null {
  try {
    const raw = localStorage.getItem(USER_LOCATION_KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as Coords & { source: LocationSource }
    if (typeof v.lat !== "number" || typeof v.lng !== "number") return null
    return v
  } catch {
    return null
  }
}

export function storeUserLocation(v: (Coords & { source: LocationSource }) | null) {
  try {
    if (!v) localStorage.removeItem(USER_LOCATION_KEY)
    else
      localStorage.setItem(
        USER_LOCATION_KEY,
        JSON.stringify({ lat: Math.round(v.lat * 1000) / 1000, lng: Math.round(v.lng * 1000) / 1000, source: v.source })
      )
  } catch {
    /* gizli sekme vb. — hatırlamadan devam et */
  }
}
