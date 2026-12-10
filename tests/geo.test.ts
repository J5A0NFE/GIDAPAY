import { afterEach, describe, expect, it, vi } from "vitest"
import { canonicalCity, countryFromIso, getDeviceLocation, normalizePlace } from "@/lib/geo/location"

type Behavior = (ok: (p: unknown) => void, err: (e: unknown) => void, opts: PositionOptions) => void
const ERR = { PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 }

function stubBrowser(behavior: Behavior | null, secure = true) {
  vi.stubGlobal("window", { setTimeout, clearTimeout, isSecureContext: secure })
  vi.stubGlobal("navigator", behavior ? { geolocation: { getCurrentPosition: behavior } } : {})
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe("getDeviceLocation", () => {
  it("konum API'si yoksa 'unsupported'", async () => {
    stubBrowser(null)
    await expect(getDeviceLocation()).rejects.toBe("unsupported")
  })
  it("https değilse 'insecure'", async () => {
    stubBrowser(() => {}, false)
    await expect(getDeviceLocation()).rejects.toBe("insecure")
  })
  it("izin reddinde tekrar denemeden 'denied'", async () => {
    const calls: PositionOptions[] = []
    stubBrowser((_ok, err, o) => { calls.push(o); err({ code: 1, ...ERR }) })
    await expect(getDeviceLocation()).rejects.toBe("denied")
    expect(calls).toHaveLength(1)
  })
  it("GPS yoksa düşük doğrulukla bir kez daha dener", async () => {
    const calls: PositionOptions[] = []
    stubBrowser((ok, err, o) => {
      calls.push(o)
      if (o.enableHighAccuracy) err({ code: 2, ...ERR })
      else ok({ coords: { latitude: 41, longitude: 29, accuracy: 2500 } })
    })
    await expect(getDeviceLocation()).resolves.toEqual({ lat: 41, lng: 29, accuracyM: 2500 })
    expect(calls.map((c) => c.enableHighAccuracy)).toEqual([true, false])
  })
  it("tarayıcı hiç cevap vermezse takılmaz, 'timeout' döner", async () => {
    vi.useFakeTimers()
    stubBrowser(() => { /* hiçbir callback çağrılmıyor */ })
    const p = getDeviceLocation()
    const assertion = expect(p).rejects.toBe("timeout")
    await vi.advanceTimersByTimeAsync(40000)
    await assertion
  })
})

describe("yer adı eşleştirme", () => {
  it("Türkçe harf ve büyük/küçük harf farkını yok sayar", () => {
    expect(normalizePlace("İSTANBUL")).toBe(normalizePlace("istanbul"))
    expect(canonicalCity("Turkey", "İstanbul")).toBe("Istanbul")
    expect(canonicalCity("Turkey", "Gaziantep")).toBe("Gaziantep")
    expect(canonicalCity("Turkey", "Şahinbey")).toBe("Şahinbey")
  })
  it("ülke kodunu uygulamadaki ülke adına çevirir", () => {
    expect(countryFromIso("TR")).toBe("Turkey")
    expect(countryFromIso("pl")).toBe("Other")
    expect(countryFromIso(null)).toBeNull()
  })
})
