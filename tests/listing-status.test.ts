import { describe, expect, it } from "vitest"
import {
  canOwnerChangeStatus,
  canReserve,
  effectiveListingStatus,
  errorKeyFromMessage,
  isListingLocked,
  reservationActions,
} from "@/lib/utils/listing-status"

const TODAY = "2026-11-26"
const OWNER = "owner-1"
const BUYER = "buyer-1"

describe("effectiveListingStatus", () => {
  it("tarihi geçmiş aktif ilanı 'expired' gösterir", () => {
    expect(effectiveListingStatus({ status: "available", expiryDate: "2026-11-25" }, TODAY)).toBe("expired")
  })
  it("bugün biten ilan hâlâ aktiftir", () => {
    expect(effectiveListingStatus({ status: "available", expiryDate: TODAY }, TODAY)).toBe("available")
  })
  it("diğer durumları değiştirmez", () => {
    expect(effectiveListingStatus({ status: "delivered", expiryDate: "2020-01-01" }, TODAY)).toBe("delivered")
  })
})

describe("canOwnerChangeStatus (DB listings_guard ile aynı kurallar)", () => {
  it("aktif → iptal izinli", () => expect(canOwnerChangeStatus("available", "cancelled", TODAY, TODAY)).toBe(true))
  it("iptal → aktif, tarih geçmediyse izinli", () =>
    expect(canOwnerChangeStatus("cancelled", "available", TODAY, TODAY)).toBe(true))
  it("iptal → aktif, tarih geçtiyse yasak", () =>
    expect(canOwnerChangeStatus("cancelled", "available", "2026-01-01", TODAY)).toBe(false))
  it("teslim edilmiş ilan tekrar aktif yapılamaz", () =>
    expect(canOwnerChangeStatus("delivered", "available", "2030-01-01", TODAY)).toBe(false))
  it("sahibi doğrudan 'reserved' / 'delivered' yapamaz", () => {
    expect(canOwnerChangeStatus("available", "reserved", TODAY, TODAY)).toBe(false)
    expect(canOwnerChangeStatus("reserved", "delivered", TODAY, TODAY)).toBe(false)
  })
  it("rezerve ve teslim edilmiş ilan kilitlidir", () => {
    expect(isListingLocked("reserved")).toBe(true)
    expect(isListingLocked("delivered")).toBe(true)
    expect(isListingLocked("available")).toBe(false)
  })
})

describe("canReserve", () => {
  const listing = { status: "available" as const, expiryDate: TODAY, ownerId: OWNER }
  it("başkasının aktif ilanı rezerve edilebilir", () => expect(canReserve(listing, BUYER, TODAY)).toBe(true))
  it("kendi ilanı rezerve edilemez", () => expect(canReserve(listing, OWNER, TODAY)).toBe(false))
  it("giriş yapmadan rezerve edilemez", () => expect(canReserve(listing, null, TODAY)).toBe(false))
  it("rezerve edilmiş ilan tekrar rezerve edilemez", () =>
    expect(canReserve({ ...listing, status: "reserved" }, BUYER, TODAY)).toBe(false))
})

describe("reservationActions (iki taraflı teslimat)", () => {
  const base = {
    ownerId: OWNER,
    requesterId: BUYER,
    ownerConfirmedAt: null as string | null,
    requesterConfirmedAt: null as string | null,
  }
  it("beklemede: yalnızca sahip onaylayabilir, iki taraf iptal edebilir", () => {
    const r = { ...base, status: "pending" as const }
    expect(reservationActions(r, OWNER).canApprove).toBe(true)
    expect(reservationActions(r, BUYER).canApprove).toBe(false)
    expect(reservationActions(r, BUYER).canCancel).toBe(true)
    expect(reservationActions(r, OWNER).canConfirmHandover).toBe(false)
  })
  it("onaylı: her taraf kendi teslim onayını verir", () => {
    const r = { ...base, status: "confirmed" as const, ownerConfirmedAt: "x" }
    expect(reservationActions(r, OWNER).canConfirmHandover).toBe(false)
    expect(reservationActions(r, OWNER).waitingForOther).toBe(true)
    expect(reservationActions(r, BUYER).canConfirmHandover).toBe(true)
  })
  it("teslimat onayı başladıktan sonra iki taraf da iptal edemez", () => {
    const r = { ...base, status: "confirmed" as const, ownerConfirmedAt: "x" }
    expect(reservationActions(r, OWNER).canCancel).toBe(false)
    expect(reservationActions(r, BUYER).canCancel).toBe(false)
  })
  it("taraf olmayan kullanıcı hiçbir işlem yapamaz", () => {
    const a = reservationActions({ ...base, status: "confirmed" as const }, "stranger")
    expect(Object.values(a).every((v) => v === false)).toBe(true)
  })
  it("tamamlanmış rezervasyonda işlem kalmaz", () => {
    const a = reservationActions({ ...base, status: "completed" as const, ownerConfirmedAt: "x", requesterConfirmedAt: "y" }, BUYER)
    expect(a.canCancel || a.canConfirmHandover || a.canApprove).toBe(false)
  })
})

describe("errorKeyFromMessage", () => {
  it("GP kodlarını çeviri anahtarına çevirir", () => {
    expect(errorKeyFromMessage("GP_NOT_AVAILABLE")).toBe("errors.notAvailable")
    expect(errorKeyFromMessage('P0001: GP_OWN_LISTING')).toBe("errors.ownListing")
  })
  it("benzersiz indeks ihlalini 'müsait değil' olarak gösterir", () => {
    expect(errorKeyFromMessage('duplicate key value violates unique constraint "uniq_active_reservation_per_listing"')).toBe("errors.notAvailable")
  })
  it("bilinmeyen hatada null döner", () => expect(errorKeyFromMessage("network down")).toBeNull())
})
