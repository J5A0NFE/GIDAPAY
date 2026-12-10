/**
 * İlan sorgusu için yardımcı saf fonksiyonlar (test edilebilir).
 */

/**
 * Arama metnini PostgREST `or=(...)` filtresine güvenle koyabilmek için
 * temizler. Virgül, parantez ve joker karakterler filtre sözdizimini
 * bozabileceği için boşlukla değiştirilir.
 */
export function sanitizeSearch(input: string): string {
  return input
    .replace(/[,()%*\\:."']/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60)
}

export interface BoundingBox {
  minLat: number
  maxLat: number
  minLng: number
  maxLng: number
}

/**
 * Bir noktanın çevresinde `radiusKm` yarıçaplı daireyi içine alan dikdörtgen.
 * Mesafe filtresi önce bu kutu ile veritabanında yapılır (indeks dostu,
 * PostGIS gerektirmez); kesin mesafe sonra haversine ile hesaplanır.
 */
export function boundingBox(lat: number, lng: number, radiusKm: number): BoundingBox {
  const latDelta = radiusKm / 111.32
  // Kutuplara yakın yerlerde boylam derecesi kısalır; cos(0)'a bölünmeyi önle.
  const cosLat = Math.max(Math.cos((lat * Math.PI) / 180), 0.01)
  const lngDelta = radiusKm / (111.32 * cosLat)
  return {
    minLat: Math.max(lat - latDelta, -90),
    maxLat: Math.min(lat + latDelta, 90),
    minLng: Math.max(lng - lngDelta, -180),
    maxLng: Math.min(lng + lngDelta, 180),
  }
}

/** Sayfalama: sayfa numarasından Supabase `range(from, to)` değerleri. */
export function pageRange(page: number, pageSize: number): { from: number; to: number } {
  const from = page * pageSize
  // Bir fazla kayıt istenir: dönerse "daha fazla var" demektir (ayrı count sorgusu gerekmez).
  return { from, to: from + pageSize }
}
