"use client"

/**
 * Mahallem sayfası (/mahalle).
 *
 * 1. Şehir seçilir (yalnızca aktif ilanı olan şehirler).
 * 2. Mahalleler; aktif ürün, paylaşan kişi ve işletme sayılarıyla listelenir.
 *    Kullanıcının konumu biliniyorsa "Konumuma göre seç" mahalleyi otomatik bulur.
 * 3. Seçilen mahalledeki ürünler, paylaşan kişi/işletmeye göre gruplanmış bir
 *    tabloda gösterilir: tür, miktar, ağırlık, son tüketim, durum.
 * 4. Yardım kuruluşu hesapları ürünleri seçip tek seferde toplu talep
 *    oluşturabilir (reserve_listings_bulk). Sonuç ürün ürün gösterilir.
 */
import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { AlertCircle, Building2, HeartHandshake, Loader2, MapPin, Navigation } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useAuthContext } from "@/contexts/auth-context"
import { useFoodShare } from "@/contexts/food-share-context"
import { useLocale } from "@/contexts/locale-context"
import { useErrorMessage } from "@/hooks/use-error-message"
import {
  fetchCitiesWithListings,
  fetchNeighborhoodListings,
  fetchNeighborhoods,
  type CityOption,
  type NeighborhoodListing,
  type NeighborhoodSummary,
} from "@/lib/api/neighborhoods"
import { reserveListingsBulk, type BulkResult } from "@/lib/api/reservations"
import { normalizePlace, reverseGeocode } from "@/lib/geo/location"
import { daysLeft, fmtDateShort, formatQuantity } from "@/lib/utils/food-share"
import { ListingStatusBadge } from "./status-badge"
import { useOpenAuth } from "./app-shell"

const MAX_BULK = 20

export function NeighborhoodView() {
  const { user, profile } = useAuthContext()
  const { userLocation, dataVersion, refreshListings } = useFoodShare()
  const { t, dateLocale } = useLocale()
  const toMessage = useErrorMessage()
  const openAuth = useOpenAuth()

  const [cities, setCities] = useState<CityOption[]>([])
  const [city, setCity] = useState("")
  const [hoods, setHoods] = useState<NeighborhoodSummary[]>([])
  const [hood, setHood] = useState("")
  const [items, setItems] = useState<NeighborhoodListing[]>([])
  const [loadingItems, setLoadingItems] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [locating, setLocating] = useState(false)
  // Seçili ilan kimlikleri (Set: hızlı ekle/çıkar/sorgula).
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [note, setNote] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [results, setResults] = useState<BulkResult[] | null>(null)
  // Talep anındaki ürün adları (liste yenilenince talep edilenler listeden düşer).
  const [resultNames, setResultNames] = useState<Record<string, string>>({})

  const isCharity = profile?.accountType === "charity"

  useEffect(() => {
    fetchCitiesWithListings()
      .then((c) => {
        setCities(c)
        setCity((cur) => cur || c[0]?.city || "")
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
  }, [dataVersion])

  useEffect(() => {
    if (!city) return
    let cancelled = false
    fetchNeighborhoods(city)
      .then((h) => {
        // Seçili mahalle listede kalmasa bile (ör. tüm ürünleri talep edildi)
        // seçim korunur; ekranda "aktif ilan yok" gösterilir.
        if (!cancelled) setHoods(h)
      })
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : String(e)))
    return () => {
      cancelled = true
    }
  }, [city, dataVersion])

  const loadItems = useCallback(async () => {
    if (!city || !hood) {
      setItems([])
      return
    }
    setLoadingItems(true)
    setError(null)
    try {
      setItems(await fetchNeighborhoodListings(city, hood))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoadingItems(false)
    }
  }, [city, hood])

  useEffect(() => {
    void loadItems()
  }, [loadItems, dataVersion])

  // Seçim ve son toplu talep sonucu yalnızca mahalle değişince sıfırlanır
  // (talepten sonraki veri yenilemesi sonucu silmemeli).
  useEffect(() => {
    setSelected(new Set())
    setResults(null)
  }, [city, hood])

  /** Kullanıcının konumunu mahalleye çevirip listede varsa seçer. */
  const pickByLocation = async () => {
    if (!userLocation) return
    setLocating(true)
    const r = await reverseGeocode(userLocation)
    setLocating(false)
    const cityMatch = r?.city && cities.find((c) => normalizePlace(c.city) === normalizePlace(r.city!))
    if (!r || !cityMatch) {
      toast.message(t("hood.notFoundForLocation"))
      return
    }
    setCity(cityMatch.city)
    const list = await fetchNeighborhoods(cityMatch.city)
    setHoods(list)
    const h = r.neighborhood && list.find((x) => normalizePlace(x.neighborhood) === normalizePlace(r.neighborhood!))
    if (h) setHood(h.neighborhood)
    else toast.message(t("hood.notFoundForLocation"))
  }

  // Ürünler ilan sahibine göre gruplanır (aynı işletmenin ürünleri bir arada).
  const groups = useMemo(() => {
    const m = new Map<string, { owner: string; type: NeighborhoodListing["ownerAccountType"]; rows: NeighborhoodListing[] }>()
    for (const l of items) {
      const g = m.get(l.ownerId) ?? { owner: l.ownerUsername ?? "?", type: l.ownerAccountType, rows: [] }
      g.rows.push(l)
      m.set(l.ownerId, g)
    }
    return [...m.values()].sort((a, b) => b.rows.length - a.rows.length)
  }, [items])

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else if (next.size >= MAX_BULK) toast.message(t("hood.maxReached"))
      else next.add(id)
      return next
    })

  const submit = async () => {
    if (!user) return openAuth()
    setSubmitting(true)
    try {
      setResultNames(Object.fromEntries(items.filter((i) => selected.has(i.id)).map((i) => [i.id, i.name])))
      const res = await reserveListingsBulk([...selected], note.trim() || null)
      setResults(res)
      setSelected(new Set())
      setNote("")
      await refreshListings()
    } catch (e) {
      toast.error(toMessage(e))
    } finally {
      setSubmitting(false)
    }
  }

  const canSelect = !!user && isCharity
  const okCount = results?.filter((r) => r.result === "reserved").length ?? 0

  return (
    <section className="pt-24 pb-16 lg:pt-28">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-2xl lg:text-3xl font-bold">{t("hood.title")}</h1>
        <p className="text-sm text-muted-foreground mb-6 max-w-3xl">{t("hood.subtitle")}</p>

        <div className="flex flex-wrap items-end gap-3 mb-4">
          <div className="space-y-1">
            <label htmlFor="hood-city" className="text-xs font-semibold text-muted-foreground">{t("hood.city")}</label>
            <select
              id="hood-city"
              value={city}
              onChange={(e) => {
                setCity(e.target.value)
                setHood("")
              }}
              className="h-10 rounded-xl border border-border bg-background px-3 text-sm min-w-48"
            >
              {!city && <option value="">{t("hood.pickCity")}</option>}
              {cities.map((c) => (
                <option key={`${c.country}-${c.city}`} value={c.city}>
                  {c.city} ({c.activeCount})
                </option>
              ))}
            </select>
          </div>
          {userLocation && (
            <Button variant="outline" onClick={() => void pickByLocation()} disabled={locating} className="rounded-xl">
              {locating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Navigation className="w-4 h-4 mr-2" />}
              {locating ? t("hood.locating") : t("hood.useMyLocation")}
            </Button>
          )}
        </div>

        {error && (
          <p className="text-sm text-destructive mb-4 flex items-center gap-2" role="alert">
            <AlertCircle className="w-4 h-4" /> {error}
          </p>
        )}

        <h2 className="text-sm font-semibold mb-2">{t("hood.neighborhoods")}</h2>
        {city && hoods.length === 0 ? (
          <p className="text-sm text-muted-foreground mb-6">{t("hood.noNeighborhoods")}</p>
        ) : (
          <div className="flex flex-wrap gap-2 mb-6" role="list">
            {hoods.map((h) => (
              <button
                key={h.neighborhood}
                type="button"
                role="listitem"
                aria-pressed={hood === h.neighborhood}
                onClick={() => setHood(h.neighborhood)}
                className={`text-left rounded-xl border px-3 py-2 text-sm transition-colors ${
                  hood === h.neighborhood ? "border-primary bg-primary/10" : "border-border hover:bg-muted"
                }`}
              >
                <span className="font-semibold flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-primary" />
                  {h.neighborhood}
                </span>
                <span className="text-xs text-muted-foreground block">
                  {t("hood.items", { count: h.activeCount })} · {t("hood.owners", { count: h.ownerCount })}
                  {h.businessCount > 0 && ` · ${t("hood.businessesShort", { count: h.businessCount })}`}
                </span>
              </button>
            ))}
          </div>
        )}

        {results && (
          <div className="glass rounded-2xl p-4 mb-6" role="status">
            <p className="font-semibold mb-2">{t("hood.resultsTitle")}</p>
            <p className="text-sm mb-2">{t("hood.resultsSummary", { ok: okCount, total: results.length })}</p>
            <ul className="text-sm space-y-1 mb-3">
              {results.map((r) => (
                <li key={r.listingId} className="flex justify-between gap-2">
                  <span className="truncate">{resultNames[r.listingId] ?? r.listingId}</span>
                  <span className={r.result === "reserved" ? "text-primary" : "text-muted-foreground"}>
                    {t(`hood.res_${r.result}`)}
                  </span>
                </li>
              ))}
            </ul>
            {okCount > 0 && (
              <Button size="sm" asChild>
                <Link href="/rezervasyonlarim">{t("hood.goReservations")}</Link>
              </Button>
            )}
          </div>
        )}

        {!hood ? (
          <p className="text-sm text-muted-foreground">{t("hood.pickNeighborhood")}</p>
        ) : loadingItems ? (
          <div className="h-40 rounded-2xl bg-muted/40 animate-pulse" aria-busy="true" />
        ) : items.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("hood.empty")}</p>
        ) : (
          <>
            <p className="text-xs text-muted-foreground mb-3">
              {!user ? t("hood.signInHint") : isCharity ? t("hood.bulkHint") : t("hood.charityOnlyHint")}
            </p>
            <div className="space-y-4">
              {groups.map((g) => (
                <div key={g.owner} className="glass rounded-2xl overflow-hidden">
                  <div className="px-4 py-2 border-b border-border flex items-center gap-2 text-sm font-semibold">
                    {g.type === "business" ? (
                      <Building2 className="w-4 h-4 text-primary" />
                    ) : g.type === "charity" ? (
                      <HeartHandshake className="w-4 h-4 text-primary" />
                    ) : null}
                    {g.owner}
                    {g.type !== "individual" && (
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                        {g.type === "business" ? t("hood.ownerBusiness") : t("hood.ownerCharity")}
                      </span>
                    )}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="text-xs text-muted-foreground text-left">
                        <tr>
                          {canSelect && <th className="px-4 py-2 w-10"><span className="sr-only">{t("hood.select")}</span></th>}
                          <th className="px-4 py-2">{t("hood.colItem")}</th>
                          <th className="px-4 py-2">{t("hood.colQty")}</th>
                          <th className="px-4 py-2">{t("hood.colWeight")}</th>
                          <th className="px-4 py-2">{t("hood.colExpiry")}</th>
                          <th className="px-4 py-2">{t("hood.colStatus")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {g.rows.map((l) => {
                          const dl = daysLeft(l.expiryDate)
                          return (
                            <tr key={l.id} className="border-t border-border/60">
                              {canSelect && (
                                <td className="px-4 py-2">
                                  <input
                                    type="checkbox"
                                    className="w-4 h-4 accent-[var(--primary)]"
                                    checked={selected.has(l.id)}
                                    disabled={l.ownerId === user?.id}
                                    onChange={() => toggle(l.id)}
                                    aria-label={`${t("hood.select")}: ${l.name}`}
                                  />
                                </td>
                              )}
                              <td className="px-4 py-2">
                                <Link href={`/ilan/${encodeURIComponent(l.id)}`} className="font-medium hover:underline">
                                  {l.name}
                                </Link>
                                {l.foodType && <span className="block text-xs text-muted-foreground">{t(`foodTypes.${l.foodType}`)}</span>}
                              </td>
                              <td className="px-4 py-2 whitespace-nowrap">
                                {formatQuantity(l.quantity, l.unit ? t(`units.${l.unit}`) : null) ?? "—"}
                              </td>
                              <td className="px-4 py-2 whitespace-nowrap">{l.weightKg != null ? `~${l.weightKg} kg` : "—"}</td>
                              <td className={`px-4 py-2 whitespace-nowrap ${dl <= 1 ? "text-destructive font-semibold" : ""}`}>
                                {fmtDateShort(l.expiryDate, dateLocale)}
                              </td>
                              <td className="px-4 py-2"><ListingStatusBadge status={l.status} /></td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {canSelect && selected.size > 0 && (
          <div className="sticky bottom-4 mt-6 glass rounded-2xl p-4 shadow-lg border border-primary/30 flex flex-col sm:flex-row gap-3 sm:items-center">
            <p className="text-sm font-semibold shrink-0">{t("hood.selected", { count: selected.size })}</p>
            <input
              value={note}
              maxLength={300}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t("hood.note")}
              aria-label={t("hood.note")}
              className="flex-1 h-10 rounded-xl border border-border bg-background px-3 text-sm"
            />
            <Button onClick={() => void submit()} disabled={submitting} className="rounded-xl">
              {submitting ? t("common.saving") : `${t("hood.bulkSubmit")} (${selected.size})`}
            </Button>
          </div>
        )}
      </div>
    </section>
  )
}
