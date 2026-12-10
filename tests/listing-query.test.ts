import { describe, expect, it } from "vitest"
import { boundingBox, pageRange, sanitizeSearch } from "@/lib/utils/listing-query"
import { haversineKm } from "@/lib/utils/food-share"

describe("sanitizeSearch", () => {
  it("PostgREST filtre sözdizimini bozan karakterleri temizler", () => {
    expect(sanitizeSearch("domates),owner_id.eq.x")).toBe("domates owner_id eq x")
    expect(sanitizeSearch("  %ekmek*  ")).toBe("ekmek")
  })
  it("uzun metni keser", () => expect(sanitizeSearch("a".repeat(200)).length).toBe(60))
})

describe("boundingBox", () => {
  it("kutunun kenar orta noktaları yaklaşık yarıçap kadar uzaktadır", () => {
    const [lat, lng, r] = [41.0082, 28.9784, 10] // İstanbul
    const b = boundingBox(lat, lng, r)
    expect(haversineKm(lat, lng, b.maxLat, lng)).toBeCloseTo(r, 0)
    expect(haversineKm(lat, lng, lat, b.maxLng)).toBeCloseTo(r, 0)
  })
})

describe("pageRange", () => {
  it("hasMore tespiti için bir fazla kayıt ister", () => {
    expect(pageRange(0, 12)).toEqual({ from: 0, to: 12 })
    expect(pageRange(2, 12)).toEqual({ from: 24, to: 36 })
  })
})
