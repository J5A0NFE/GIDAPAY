"use client"

import { useCallback, useEffect, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  Leaf,
  Camera,
  MapPin,
  Calendar,
  Package,
  Sparkles,
  CheckCircle,
  Upload,
  X,
  Building2,
  Navigation,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import Image from "next/image"
import { useFoodShare } from "@/contexts/food-share-context"
import { useAuthContext } from "@/contexts/auth-context"
import { CATEGORY_KEYS, COUNTRIES } from "@/lib/constants/food-share"

const perks = [
  {
    icon: Leaf,
    title: "Prevent Waste",
    description: "Turn surplus food into someone's meal",
    color: "from-primary to-secondary",
  },
  {
    icon: Building2,
    title: "Build Community",
    description: "Strengthen neighborhood connections",
    color: "from-secondary to-accent",
  },
  {
    icon: Sparkles,
    title: "Track Impact",
    description: "See your CO2 savings grow",
    color: "from-accent to-primary",
  },
]

function buildDateOptions(): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = []
  const today = new Date()
  for (let i = 1; i <= 14; i++) {
    const d = new Date(today)
    d.setDate(today.getDate() + i)
    const val = d.toISOString().slice(0, 10)
    const lbl = d.toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    })
    const sfx = i === 1 ? "(tomorrow)" : ` (${i} days)`
    out.push({ value: val, label: `${lbl} ${sfx}` })
  }
  return out
}

export function ShareForm() {
  const { addListing, pickedLocation, setPickedLocation } = useFoodShare()
  const { user } = useAuthContext()

  const [name, setName] = useState("")
  const [category, setCategory] = useState("")
  const [country, setCountry] = useState("")
  const [city, setCity] = useState("")
  const [expiry, setExpiry] = useState("")
  const [latIn, setLatIn] = useState("")
  const [lngIn, setLngIn] = useState("")
  const [addrHint, setAddrHint] = useState("")
  const [ipStatus, setIpStatus] = useState("")

  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  const [errors, setErrors] = useState<Record<string, string>>({})

  const dateOptions = buildDateOptions()

  useEffect(() => {
    if (!pickedLocation) return
    setLatIn(pickedLocation.lat.toFixed(5))
    setLngIn(pickedLocation.lng.toFixed(5))
    let cancelled = false
    const { lat, lng } = pickedLocation
    setAddrHint("…")
    fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
      { headers: { "Accept-Language": "en" } }
    )
      .then((r) => r.json())
      .then((d) => {
        if (cancelled || !d?.display_name) return
        const a = d.address || {}
        const parts = [
          a.neighbourhood || a.suburb || a.quarter || a.village || a.town || a.city,
          a.city || a.county,
          a.country,
        ].filter(Boolean)
        setAddrHint(parts.length ? "📌 " + parts.join(", ") : "")
      })
      .catch(() => {
        if (!cancelled) setAddrHint("")
      })
    return () => {
      cancelled = true
    }
  }, [pickedLocation])

  const syncCoordsToMap = useCallback(() => {
    const lat = parseFloat(latIn)
    const lng = parseFloat(lngIn)
    if (Number.isNaN(lat) || Number.isNaN(lng)) return
    setPickedLocation({ lat, lng })
  }, [latIn, lngIn, setPickedLocation])

  const detectIP = async () => {
    setIpStatus("Detecting location via IP…")
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 7000)
    try {
      const res = await fetch("https://ipapi.co/json/", { signal: controller.signal })
      window.clearTimeout(timer)
      if (!res.ok) throw new Error("http")
      const d = await res.json()
      if (d.error) throw new Error(d.reason)
      const countryName = d.country_name || ""
      const cityName = d.city || ""
      const lat = parseFloat(d.latitude)
      const lng = parseFloat(d.longitude)
      if (countryName) {
        const keys = Object.keys(COUNTRIES)
        const match = keys.find((k) => k === countryName)
        setCountry(match || countryName)
      }
      if (cityName) setCity(cityName)
      if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
        setPickedLocation({ lat, lng })
      }
      setIpStatus(`Detected: ${[cityName, countryName].filter(Boolean).join(", ")}`)
    } catch {
      window.clearTimeout(timer)
      setIpStatus("Could not detect. Please enter manually.")
    }
  }

  const detectGPS = () => {
    if (!navigator.geolocation) {
      setIpStatus("Geolocation not available.")
      return
    }
    setIpStatus("Getting GPS…")
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPickedLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        })
        setIpStatus("GPS coordinates filled.")
      },
      () => setIpStatus("GPS denied. Enter coordinates manually."),
      { timeout: 8000 }
    )
  }

  const validate = () => {
    const e: Record<string, string> = {}
    if (!name.trim()) e.name = "Item name is required."
    if (!category) e.category = "Select a category."
    if (!country) e.country = "Select a country."
    if (!city.trim()) e.city = "City is required."
    if (!expiry) e.expiry = "Select a date."
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault()
    if (!validate()) return
    if (!user) {
      alert("Please sign in to add a listing.")
      return
    }
    setIsLoading(true)
    try {
      const lat = latIn ? parseFloat(latIn) : null
      const lng = lngIn ? parseFloat(lngIn) : null
      await addListing({
        name: name.trim(),
        category,
        country,
        city: city.trim(),
        expiryDate: expiry,
        lat: lat != null && !Number.isNaN(lat) ? lat : null,
        lng: lng != null && !Number.isNaN(lng) ? lng : null,
        photoDataUrl: imagePreview,
      })
      setIsSubmitted(true)
      setName("")
      setCategory("")
      setCountry("")
      setCity("")
      setExpiry("")
      setLatIn("")
      setLngIn("")
      setImagePreview(null)
      setPickedLocation(null)
      setAddrHint("")
      setErrors({})
      setTimeout(() => {
        setIsSubmitted(false)
        const el = document.getElementById("listings")
        el?.scrollIntoView({ behavior: "smooth" })
      }, 1200)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      if (msg === "SIGN_IN_REQUIRED") {
        alert("Please sign in to add a listing.")
      } else {
        alert("Error: " + msg)
      }
    } finally {
      setIsLoading(false)
    }
  }

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 512 * 1024) {
      alert("Photo must be under 500KB.")
      e.target.value = ""
      return
    }
    const reader = new FileReader()
    reader.onloadend = () => setImagePreview(reader.result as string)
    reader.readAsDataURL(file)
  }

  const countryKeys = Object.keys(COUNTRIES).sort()

  return (
    <section id="add" className="py-16 lg:py-24 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-background via-muted/30 to-background -z-10" />
      <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-primary/10 to-secondary/10 rounded-full blur-3xl -z-10" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-5 gap-12 items-start">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            className="lg:col-span-2 lg:sticky lg:top-32"
          >
            <motion.div
              initial={{ scale: 0 }}
              whileInView={{ scale: 1 }}
              viewport={{ once: true }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-4"
            >
              <Package className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium text-primary">Add New Item</span>
            </motion.div>

            <h2 className="text-3xl lg:text-4xl font-bold mb-4 text-balance">
              Share with Your Neighbors
            </h2>
            <p className="text-muted-foreground leading-relaxed mb-8">
              Have surplus food? Share it with someone who needs it. Pick a location on the map above,
              or use GPS / IP detection.
            </p>

            <div className="space-y-4">
              {perks.map((perk, index) => (
                <motion.div
                  key={perk.title}
                  initial={{ opacity: 0, x: -20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.1 }}
                  whileHover={{ x: 5 }}
                  className="group flex items-start gap-4 p-4 rounded-xl glass cursor-pointer"
                >
                  <div
                    className={`w-12 h-12 rounded-xl bg-gradient-to-br ${perk.color} flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform`}
                  >
                    <perk.icon className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h4 className="font-bold text-foreground group-hover:text-primary transition-colors">
                      {perk.title}
                    </h4>
                    <p className="text-sm text-muted-foreground">{perk.description}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            className="lg:col-span-3"
          >
            <div className="glass rounded-3xl p-6 lg:p-8 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-primary/10 to-secondary/10 rounded-full blur-2xl -z-10" />

              <div className="flex items-center gap-3 mb-8 pb-6 border-b border-border">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
                  <Leaf className="w-5 h-5 text-white" />
                </div>
                <h3 className="text-xl font-bold">Share a New Item</h3>
              </div>

              <AnimatePresence mode="wait">
                {isSubmitted ? (
                  <motion.div
                    key="success"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="text-center py-12"
                  >
                    <div className="w-20 h-20 rounded-full bg-gradient-to-br from-secondary to-primary flex items-center justify-center mx-auto mb-6">
                      <CheckCircle className="w-10 h-10 text-white" />
                    </div>
                    <h4 className="text-2xl font-bold mb-2">Thank You!</h4>
                    <p className="text-muted-foreground">
                      Your item has been shared with the community.
                    </p>
                  </motion.div>
                ) : (
                  <motion.form
                    key="form"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onSubmit={handleSubmit}
                    className="space-y-6"
                  >
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                          Item Name *
                        </label>
                        <input
                          type="text"
                          value={name}
                          maxLength={60}
                          onChange={(e) => setName(e.target.value)}
                          className={`w-full px-4 py-3 rounded-xl bg-background border ${
                            errors.name ? "border-destructive" : "border-border"
                          } focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all`}
                          placeholder="e.g. Fresh tomatoes"
                        />
                        {errors.name && (
                          <p className="text-xs text-destructive">{errors.name}</p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                          Category *
                        </label>
                        <select
                          value={category}
                          onChange={(e) => setCategory(e.target.value)}
                          className={`w-full px-4 py-3 rounded-xl bg-background border ${
                            errors.category ? "border-destructive" : "border-border"
                          } focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all cursor-pointer`}
                        >
                          <option value="">Select category</option>
                          {CATEGORY_KEYS.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                        {errors.category && (
                          <p className="text-xs text-destructive">{errors.category}</p>
                        )}
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                          Country *
                        </label>
                        <select
                          value={country}
                          onChange={(e) => {
                            setCountry(e.target.value)
                            setCity("")
                          }}
                          className={`w-full px-4 py-3 rounded-xl bg-background border ${
                            errors.country ? "border-destructive" : "border-border"
                          } focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all cursor-pointer`}
                        >
                          <option value="">Select country</option>
                          {countryKeys.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                        {errors.country && (
                          <p className="text-xs text-destructive">{errors.country}</p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                          <MapPin className="w-3 h-3" />
                          City *
                        </label>
                        <input
                          type="text"
                          list="city-suggestions"
                          value={city}
                          maxLength={80}
                          onChange={(e) => setCity(e.target.value)}
                          className={`w-full px-4 py-3 rounded-xl bg-background border ${
                            errors.city ? "border-destructive" : "border-border"
                          } focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all`}
                          placeholder="e.g. Istanbul"
                        />
                        <datalist id="city-suggestions">
                          {(COUNTRIES[country] || []).map((c) => (
                            <option key={c} value={c} />
                          ))}
                        </datalist>
                        {errors.city && (
                          <p className="text-xs text-destructive">{errors.city}</p>
                        )}
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      className="w-full border-dashed border-primary/40"
                      onClick={detectIP}
                    >
                      <Navigation className="w-4 h-4 mr-2" />
                      Auto-detect location (IP)
                    </Button>
                    {ipStatus && (
                      <p className="text-xs text-muted-foreground">{ipStatus}</p>
                    )}

                    <div className="grid sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                          Latitude
                        </label>
                        <input
                          type="number"
                          step="0.0001"
                          value={latIn}
                          onChange={(e) => setLatIn(e.target.value)}
                          onBlur={syncCoordsToMap}
                          className="w-full px-4 py-3 rounded-xl bg-background border border-border focus:border-primary outline-none"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                          Longitude
                        </label>
                        <input
                          type="number"
                          step="0.0001"
                          value={lngIn}
                          onChange={(e) => setLngIn(e.target.value)}
                          onBlur={syncCoordsToMap}
                          className="w-full px-4 py-3 rounded-xl bg-background border border-border focus:border-primary outline-none"
                        />
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground border border-dashed border-primary/30 rounded-lg px-3 py-2">
                      🗺️ Click the neighborhood map to drop a pin; coordinates sync here.
                    </p>
                    {addrHint && <p className="text-xs text-primary italic">{addrHint}</p>}
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={detectGPS}
                    >
                      Use GPS (more precise)
                    </Button>
                    {pickedLocation && (
                      <Button
                        type="button"
                        variant="ghost"
                        className="w-full text-destructive"
                        onClick={() => {
                          setPickedLocation(null)
                          setLatIn("")
                          setLngIn("")
                          setAddrHint("")
                        }}
                      >
                        Clear map location
                      </Button>
                    )}

                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                        <Calendar className="w-3 h-3" />
                        Best before *
                      </label>
                      <select
                        value={expiry}
                        onChange={(e) => setExpiry(e.target.value)}
                        className={`w-full px-4 py-3 rounded-xl bg-background border ${
                          errors.expiry ? "border-destructive" : "border-border"
                        } focus:border-primary outline-none cursor-pointer`}
                      >
                        <option value="">—</option>
                        {dateOptions.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                      {errors.expiry && (
                        <p className="text-xs text-destructive">{errors.expiry}</p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                        <Camera className="w-3 h-3" />
                        Photo (optional, max 500KB)
                      </label>
                      {imagePreview ? (
                        <div className="relative rounded-xl overflow-hidden">
                          <Image
                            src={imagePreview}
                            alt="Preview"
                            width={400}
                            height={200}
                            className="w-full h-40 object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => setImagePreview(null)}
                            className="absolute top-2 right-2 w-8 h-8 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <label className="flex flex-col items-center justify-center w-full h-32 rounded-xl border-2 border-dashed border-border hover:border-primary/50 bg-muted/30 cursor-pointer transition-colors group">
                          <Upload className="w-8 h-8 text-muted-foreground group-hover:text-primary transition-colors mb-2" />
                          <span className="text-sm text-muted-foreground group-hover:text-primary transition-colors">
                            Click to upload image
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleImageChange}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>

                    <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}>
                      <Button
                        type="submit"
                        disabled={isLoading}
                        className="w-full py-6 rounded-xl bg-gradient-to-r from-primary to-secondary hover:shadow-xl hover:shadow-primary/30 transition-all duration-300 font-bold text-base group"
                      >
                        {isLoading ? (
                          <span className="inline-block w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                          <>
                            <Leaf className="w-5 h-5 mr-2 group-hover:rotate-12 transition-transform" />
                            Share with Your Community
                          </>
                        )}
                      </Button>
                    </motion.div>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
