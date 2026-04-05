"use client"

import { useEffect, useRef } from "react"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import type { Listing } from "@/lib/types/food-share"

interface LeafletMapProps {
  listings: Listing[]
  pickedLocation: { lat: number; lng: number } | null
  onPickLocation: (lat: number, lng: number) => void
  locateCenter?: { lat: number; lng: number } | null
}

export function LeafletMap({
  listings,
  pickedLocation,
  onPickLocation,
  locateCenter,
}: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const markersRef = useRef<L.Marker[]>([])
  const pickRef = useRef<L.Marker | null>(null)
  const pickHandlerRef = useRef(onPickLocation)
  pickHandlerRef.current = onPickLocation

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    const map = L.map(containerRef.current).setView([20, 10], 2)
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap",
      maxZoom: 18,
    }).addTo(map)
    map.on("click", (e: L.LeafletMouseEvent) => {
      pickHandlerRef.current(e.latlng.lat, e.latlng.lng)
    })
    mapRef.current = map
    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    markersRef.current.forEach((m) => m.remove())
    markersRef.current = []
    listings.forEach((p) => {
      if (p.lat == null || p.lng == null) return
      const isRes = p.status === "reserved"
      const icon = L.divIcon({
        html: `<div style="width:14px;height:14px;border-radius:50%;background:${isRes ? "#c0392b" : "#2a8030"};border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.3)"></div>`,
        className: "",
        iconSize: [14, 14],
        iconAnchor: [7, 7],
      })
      const m = L.marker([p.lat, p.lng], { icon })
        .bindPopup(
          `<b>${escapeHtml(p.name)}</b><br>${[p.city, p.country].filter(Boolean).join(", ")}`
        )
        .addTo(map)
      markersRef.current.push(m)
    })
  }, [listings])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (pickRef.current) {
      pickRef.current.remove()
      pickRef.current = null
    }
    if (!pickedLocation) return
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
      pickHandlerRef.current(pos.lat, pos.lng)
    })
    pickRef.current = marker
    map.flyTo([pickedLocation.lat, pickedLocation.lng], Math.max(map.getZoom(), 14), {
      animate: true,
      duration: 0.5,
    })
  }, [pickedLocation])

  useEffect(() => {
    if (!locateCenter || !mapRef.current) return
    mapRef.current.setView([locateCenter.lat, locateCenter.lng], 13)
  }, [locateCenter])

  return (
    <div
      ref={containerRef}
      className="h-[400px] lg:h-[500px] w-full rounded-3xl border border-border z-0"
    />
  )
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}
