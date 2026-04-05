"use client"

import dynamic from "next/dynamic"
import { useCallback, useState } from "react"
import { motion } from "framer-motion"
import { MapPin, Navigation } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useFoodShare } from "@/contexts/food-share-context"

const LeafletMap = dynamic(
  () => import("./leaflet-map").then((m) => m.LeafletMap),
  { ssr: false, loading: () => <MapSkeleton /> }
)

function MapSkeleton() {
  return (
    <div className="h-[400px] lg:h-[500px] w-full rounded-3xl border border-border bg-muted/40 animate-pulse" />
  )
}

export function MapSection() {
  const {
    filteredListings,
    pickedLocation,
    setPickedLocation,
    setUserCoords,
  } = useFoodShare()

  const [mapToast, setMapToast] = useState<string | null>(null)
  const [locateCenter, setLocateCenter] = useState<{ lat: number; lng: number } | null>(null)
  const [locating, setLocating] = useState(false)
  const [userPosLabel, setUserPosLabel] = useState<string | null>(null)

  const onPickLocation = useCallback(
    (lat: number, lng: number) => {
      setPickedLocation({ lat, lng })
      setMapToast("Location selected")
      window.setTimeout(() => setMapToast(null), 2500)
    },
    [setPickedLocation]
  )

  const locateUser = () => {
    setLocating(true)
    const done = () => setLocating(false)
    if (!navigator.geolocation) {
      done()
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude
        const lng = pos.coords.longitude
        setUserCoords(lat, lng)
        setLocateCenter({ lat, lng })
        setUserPosLabel(`${lat.toFixed(4)}, ${lng.toFixed(4)}`)
        done()
      },
      () => {
        done()
      },
      { timeout: 6000 }
    )
  }

  return (
    <section id="map" className="py-16 lg:py-24 relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 mb-8"
        >
          <div>
            <motion.div
              initial={{ scale: 0 }}
              whileInView={{ scale: 1 }}
              viewport={{ once: true }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-4"
            >
              <MapPin className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium text-primary">Location-Based Discovery</span>
            </motion.div>
            <h2 className="text-3xl lg:text-4xl font-bold">Neighborhood Map</h2>
            <p className="text-sm text-muted-foreground mt-2 max-w-xl">
              Click the map to set your listing location (coordinates sync to the share form). Green
              markers are available; red are reserved.
            </p>
          </div>

          <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
            <Button
              variant="outline"
              className="rounded-xl border-primary text-primary hover:bg-primary hover:text-primary-foreground"
              onClick={locateUser}
              disabled={locating}
            >
              <Navigation className="w-4 h-4 mr-2" />
              {locating ? "Locating…" : "Find My Location"}
            </Button>
          </motion.div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="relative glass rounded-3xl overflow-hidden"
        >
          <LeafletMap
            listings={filteredListings}
            pickedLocation={pickedLocation}
            onPickLocation={onPickLocation}
            locateCenter={locateCenter}
          />
          {userPosLabel && (
            <p className="px-4 py-2 text-xs text-muted-foreground border-t border-border">
              📍 {userPosLabel}
            </p>
          )}
          <div className="p-4 border-t border-border flex flex-wrap items-center gap-6">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-gradient-to-br from-secondary to-primary" />
              <span className="text-sm text-muted-foreground">Available</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-muted" />
              <span className="text-sm text-muted-foreground">Reserved</span>
            </div>
          </div>
        </motion.div>
      </div>

      {mapToast && (
        <div className="fixed bottom-6 left-1/2 z-[100] -translate-x-1/2 rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground shadow-lg">
          {mapToast}
        </div>
      )}
    </section>
  )
}
