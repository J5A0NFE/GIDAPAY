"use client"

/**
 * Leaflet harita sarmalayıcısı. Üç tür işaret gösterir:
 *  - İlan işaretleri (yeşil = aktif, gri = diğer); tıklayınca özet açılır.
 *  - Seçilen ilan konumu (turuncu, sürüklenebilir) — paylaşım formuyla senkron.
 *  - Kullanıcının kendi konumu (mavi nokta + doğruluk dairesi).
 * Haritaya tıklama ve turuncu işaretin sürüklenmesi AYRI callback'lerdir;
 * böylece "benim konumum" modunda işaret sürüklemek kullanıcı konumunu bozmaz.
 */
import { useEffect, useRef } from "react"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import type { Listing } from "@/lib/types/food-share"

type LatLng = { lat: number; lng: number }

interface LeafletMapProps {
  listings: Listing[]
  /** İlan için seçilmiş konum (turuncu işaret). */
  pickedLocation?: LatLng | null
  /** Haritada boş bir yere tıklanınca. Verilmezse harita tıklamaya tepki vermez. */
  onMapClick?: (lat: number, lng: number) => void
  /** Turuncu işaret sürüklenince. */
  onPickedMove?: (lat: number, lng: number) => void
  /** Kullanıcının kendi konumu (mavi nokta). */
  userLocation?: (LatLng & { accuracyM?: number }) | null
  /** Haritayı bu noktaya götür (her yeni nesnede bir kez uygulanır). */
  centerOn?: (LatLng & { zoom?: number }) | null
  /** Listede "Haritada göster" denilen ilan; harita oraya gider ve özeti açar. */
  focusedListingId?: string | null
  /** Açılır özet (popup) için çevrilmiş etiketler. */
  popupLabels: {
    status: (l: Listing) => string
    category: (l: Listing) => string
    details: string
    myLocation?: string
  }
  /** Tailwind yükseklik sınıfı (detay sayfasında daha küçük harita). */
  heightClass?: string
}

export function LeafletMap({
  listings,
  pickedLocation = null,
  onMapClick,
  onPickedMove,
  userLocation = null,
  centerOn = null,
  focusedListingId,
  popupLabels,
  heightClass = "h-[400px] lg:h-[500px]",
}: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  // İlan ID → işaretçi. Odaklanılacak ilanın işaretçisine doğrudan erişmek için Map kullanılır.
  const markersRef = useRef<Map<string, L.Marker>>(new Map())
  const pickRef = useRef<L.Marker | null>(null)
  const userLayerRef = useRef<L.LayerGroup | null>(null)
  // Kullanıcı haritayı kendisi hareket ettirdiyse otomatik çerçeveleme yapılmaz.
  const framedRef = useRef(false)

  // Harita oluşturulurken (yalnızca bir kez) kullanılacak başlangıç noktası.
  const initialRef = useRef(
    centerOn
      ? { lat: centerOn.lat, lng: centerOn.lng, zoom: centerOn.zoom ?? 13 }
      : userLocation
        ? { lat: userLocation.lat, lng: userLocation.lng, zoom: 13 }
        : pickedLocation
          ? { lat: pickedLocation.lat, lng: pickedLocation.lng, zoom: 15 }
          : null
  )

  // Leaflet olay dinleyicileri bir kez bağlanır; en güncel callback'lere ref üzerinden ulaşılır.
  const clickRef = useRef(onMapClick)
  const moveRef = useRef(onPickedMove)
  const labelsRef = useRef(popupLabels)
  useEffect(() => {
    clickRef.current = onMapClick
    moveRef.current = onPickedMove
    labelsRef.current = popupLabels
  }, [onMapClick, onPickedMove, popupLabels])

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    // Başlangıç görünümü: hedef nokta > kullanıcı konumu > seçili ilan konumu > Türkiye.
    const start = initialRef.current
    const map = L.map(containerRef.current).setView(
      start ? [start.lat, start.lng] : [39, 35],
      start ? start.zoom : 5
    )
    if (start) framedRef.current = true
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap",
      maxZoom: 19,
    }).addTo(map)
    map.on("click", (e: L.LeafletMouseEvent) => clickRef.current?.(e.latlng.lat, e.latlng.lng))
    map.on("dragstart", () => {
      framedRef.current = true
    })
    mapRef.current = map
    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [])

  // Tıklanabilir haritada imleç artı işareti olur (seçim yapılabildiği anlaşılsın).
  useEffect(() => {
    if (containerRef.current) containerRef.current.style.cursor = onMapClick ? "crosshair" : ""
  }, [onMapClick])

  // İlan işaretleri
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    markersRef.current.forEach((m) => m.remove())
    markersRef.current.clear()
    const labels = labelsRef.current
    const points: L.LatLngExpression[] = []
    listings.forEach((p) => {
      if (p.lat == null || p.lng == null) return
      const isAvailable = p.status === "available"
      const icon = L.divIcon({
        html: `<div style="width:14px;height:14px;border-radius:50%;background:${isAvailable ? "#2a8030" : "#9ca3af"};border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.3)"></div>`,
        className: "",
        iconSize: [14, 14],
        iconAnchor: [7, 7],
      })
      // Popup içeriği HTML metni olduğu için kullanıcı girdileri escape edilir (XSS önlemi).
      const href = `/ilan/${encodeURIComponent(p.id)}`
      const place = [p.neighborhood, p.city, p.country].filter(Boolean).join(", ")
      const popup = `
        <div style="min-width:160px">
          <b>${escapeHtml(p.name)}</b><br>
          <span style="font-size:12px">${escapeHtml(labels.category(p))} · ${escapeHtml(labels.status(p))}</span><br>
          <span style="font-size:12px;color:#666">${escapeHtml(place)}</span><br>
          <a href="${href}" style="font-weight:600">${escapeHtml(labels.details)} →</a>
        </div>`
      const m = L.marker([p.lat, p.lng], { icon }).bindPopup(popup).addTo(map)
      markersRef.current.set(p.id, m)
      points.push([p.lat, p.lng])
    })
    // İlk yüklemede (başka bir hedef yoksa) haritayı ilanları kapsayacak şekilde çerçevele.
    if (!framedRef.current && points.length > 0 && !userLocation && !pickedLocation && !centerOn) {
      map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 13 })
      framedRef.current = true
    }
    // userLocation/pickedLocation/centerOn burada yalnızca "ilk çerçeveleme" kararı için okunur.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listings])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !focusedListingId) return
    const marker = markersRef.current.get(focusedListingId)
    if (!marker) return
    framedRef.current = true
    map.setView(marker.getLatLng(), Math.max(map.getZoom(), 14))
    marker.openPopup()
  }, [focusedListingId, listings])

  // Seçilen ilan konumu (turuncu, sürüklenebilir). İşaret yeniden yaratılmaz,
  // yalnızca taşınır; böylece sürükleme sırasında titreme olmaz.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (!pickedLocation) {
      pickRef.current?.remove()
      pickRef.current = null
      return
    }
    if (pickRef.current) {
      const cur = pickRef.current.getLatLng()
      if (cur.lat === pickedLocation.lat && cur.lng === pickedLocation.lng) return
      pickRef.current.setLatLng([pickedLocation.lat, pickedLocation.lng])
    } else {
      const icon = L.divIcon({
        className: "leaflet-pick-icon",
        html: `<div style="width:26px;height:26px;border-radius:50% 50% 50% 0;background:#e67e22;border:3px solid #fff;box-shadow:0 3px 12px rgba(230,126,34,.6);transform:rotate(-45deg)"></div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 26],
      })
      const marker = L.marker([pickedLocation.lat, pickedLocation.lng], {
        icon,
        draggable: true,
        zIndexOffset: 1000,
      }).addTo(map)
      marker.on("dragend", () => {
        const pos = marker.getLatLng()
        moveRef.current?.(pos.lat, pos.lng)
      })
      pickRef.current = marker
    }
    framedRef.current = true
    map.setView([pickedLocation.lat, pickedLocation.lng], Math.max(map.getZoom(), 15))
  }, [pickedLocation])

  // Kullanıcının kendi konumu
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    userLayerRef.current?.remove()
    userLayerRef.current = null
    if (!userLocation) return
    const group = L.layerGroup()
    if (userLocation.accuracyM && userLocation.accuracyM > 30) {
      L.circle([userLocation.lat, userLocation.lng], {
        radius: Math.min(userLocation.accuracyM, 50000),
        color: "#2563eb",
        weight: 1,
        fillOpacity: 0.08,
        interactive: false,
      }).addTo(group)
    }
    L.circleMarker([userLocation.lat, userLocation.lng], {
      radius: 8,
      color: "#fff",
      weight: 3,
      fillColor: "#2563eb",
      fillOpacity: 1,
    })
      .bindTooltip(escapeHtml(labelsRef.current.myLocation ?? ""))
      .addTo(group)
    group.addTo(map)
    userLayerRef.current = group
  }, [userLocation])

  useEffect(() => {
    if (!centerOn || !mapRef.current) return
    framedRef.current = true
    mapRef.current.setView([centerOn.lat, centerOn.lng], centerOn.zoom ?? 13)
  }, [centerOn])

  return <div ref={containerRef} className={`${heightClass} w-full rounded-3xl border border-border z-0`} />
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}
