"use client"

/**
 * Harita bölümü. Liste ile AYNI filtrelenmiş ilanları gösterir.
 *
 * Haritaya tıklamanın ne yapacağını kullanıcı seçer:
 *  - "Benim konumum": mesafe hesabı için kullanıcının konumu (GPS'i olmayan
 *    bilgisayarlar için elle konum seçme yolu).
 *  - "İlan konumu": paylaşım formundaki ilan konumu (turuncu işaret).
 */
import dynamic from "next/dynamic"
import { useCallback, useMemo, useState } from "react"
import { toast } from "sonner"
import { MapPin, Navigation, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useFoodShare, type MapClickMode } from "@/contexts/food-share-context"
import { useLocale } from "@/contexts/locale-context"
import { useDeviceLocation } from "@/hooks/use-device-location"
import type { Listing } from "@/lib/types/food-share"
import { effectiveListingStatus } from "@/lib/utils/listing-status"
import { GeoStatus } from "./geo-status"

const LeafletMap = dynamic(() => import("./leaflet-map").then((m) => m.LeafletMap), {
  ssr: false,
  loading: () => <div className="h-[400px] lg:h-[500px] w-full rounded-3xl border border-border bg-muted/40 animate-pulse" />,
})

export function MapSection() {
  const {
    listings,
    pickedLocation,
    setPickedLocation,
    userLocation,
    setUserLocation,
    mapClickMode,
    setMapClickMode,
    focusedListingId,
  } = useFoodShare()
  const { t, categoryLabel } = useLocale()
  const device = useDeviceLocation()
  // Haritayı belirli bir noktaya götürmek için (her yeni nesne bir kez uygulanır).
  const [centerOn, setCenterOn] = useState<{ lat: number; lng: number; zoom?: number } | null>(null)

  const popupLabels = useMemo(
    () => ({
      status: (l: Listing) => t(`status.${effectiveListingStatus(l)}`),
      category: (l: Listing) => categoryLabel(l.category),
      details: t("mapExtra.viewDetails"),
      myLocation: t("geo.myLocation"),
    }),
    [t, categoryLabel]
  )

  const onMapClick = useCallback(
    (lat: number, lng: number) => {
      if (mapClickMode === "listing") {
        setPickedLocation({ lat, lng })
        toast.success(t("map.locationSelected"))
      } else {
        setUserLocation({ lat, lng, source: "manual" })
        toast.success(t("geo.mySet"))
      }
    },
    [mapClickMode, setPickedLocation, setUserLocation, t]
  )

  const onPickedMove = useCallback(
    (lat: number, lng: number) => setPickedLocation({ lat, lng }),
    [setPickedLocation]
  )

  const locateMe = async () => {
    const fix = await device.locate()
    if (!fix) return
    setUserLocation({ lat: fix.lat, lng: fix.lng, source: "gps", accuracyM: fix.accuracyM })
    setCenterOn({ lat: fix.lat, lng: fix.lng, zoom: fix.accuracyM > 1000 ? 12 : 14 })
  }

  const modes: { key: MapClickMode; label: string }[] = [
    { key: "me", label: t("geo.modeMe") },
    { key: "listing", label: t("geo.modeListing") },
  ]

  return (
    <section id="map" className="py-16 lg:py-24 relative overflow-hidden scroll-mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 mb-6">
          <div>
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-4">
              <MapPin className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium text-primary">{t("map.badge")}</span>
            </div>
            <h2 className="text-3xl lg:text-4xl font-bold">{t("map.title")}</h2>
            <p className="text-sm text-muted-foreground mt-2 max-w-xl">{t("map.subtitle")}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              className="rounded-xl border-primary text-primary hover:bg-primary hover:text-primary-foreground"
              onClick={() => void locateMe()}
              disabled={device.state.status === "locating"}
            >
              <Navigation className="w-4 h-4 mr-2" />
              {device.state.status === "locating" ? t("geo.locating") : t("map.useLocation")}
            </Button>
            {userLocation && (
              <Button
                variant="ghost"
                className="rounded-xl"
                onClick={() => {
                  setUserLocation(null)
                  device.reset()
                  toast.message(t("geo.myCleared"))
                }}
              >
                <X className="w-4 h-4 mr-1" />
                {t("geo.clearMine")}
              </Button>
            )}
          </div>
        </div>

        <div className="mb-3 space-y-2">
          <GeoStatus state={device.state} />
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">{t("geo.clickModeLabel")}</span>
            <div className="inline-flex p-1 rounded-xl bg-muted" role="radiogroup" aria-label={t("geo.clickModeLabel")}>
              {modes.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  role="radio"
                  aria-checked={mapClickMode === m.key}
                  onClick={() => setMapClickMode(m.key)}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                    mapClickMode === m.key ? "bg-background shadow text-foreground" : "text-muted-foreground"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <span className="text-xs text-muted-foreground">
              {mapClickMode === "me" ? t("geo.pickMePrompt") : t("geo.pickPrompt")}
            </span>
          </div>
        </div>

        <div className="relative glass rounded-3xl overflow-hidden">
          <LeafletMap
            listings={listings}
            focusedListingId={focusedListingId}
            popupLabels={popupLabels}
            pickedLocation={pickedLocation}
            onMapClick={onMapClick}
            onPickedMove={onPickedMove}
            userLocation={userLocation}
            centerOn={centerOn}
          />
          <div className="p-4 border-t border-border flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
            <span className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-[#2a8030]" />{t("map.available")}</span>
            <span className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-[#9ca3af]" />{t("map.reserved")}</span>
            <span className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-[#e67e22]" />{t("geo.modeListing")}</span>
            <span className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-[#2563eb]" />{t("geo.myLocation")}</span>
            {userLocation && (
              <span className="text-xs">
                {userLocation.source === "gps" ? t("geo.sourceGps") : t("geo.sourceManual")} · {t("geo.privacyMine")}
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
