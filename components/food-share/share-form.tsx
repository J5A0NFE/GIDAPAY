"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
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
import { useLocale } from "@/contexts/locale-context"
import {
  ListingImpactFields,
  emptyImpactValues,
  parseImpactValues,
  type ImpactValues,
} from "./listing-impact-fields"
import { toast } from "sonner"
import { guessCityFromIp, reverseGeocode } from "@/lib/geo/location"
import { useDeviceLocation } from "@/hooks/use-device-location"
import { GeoStatus } from "./geo-status"
import { useErrorMessage } from "@/hooks/use-error-message"
import {
  ListingDetailFields,
  emptyDetailValues,
  parseQuantity,
  type ListingDetailValues,
} from "./listing-detail-fields"

function buildDateOptions(
  locale: string,
  tomorrow: string,
  daysSuffix: (n: number) => string
): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = []
  const today = new Date()
  for (let i = 1; i <= 14; i++) {
    const d = new Date(today)
    d.setDate(today.getDate() + i)
    const val = d.toISOString().slice(0, 10)
    const lbl = d.toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
    })
    const sfx = i === 1 ? tomorrow : daysSuffix(i)
    out.push({ value: val, label: `${lbl} ${sfx}` })
  }
  return out
}

export function ShareForm() {
  const { addListing, pickedLocation, setPickedLocation, setMapClickMode } = useFoodShare()
  const device = useDeviceLocation()
  const { user } = useAuthContext()
  const { t, categoryLabel, dateLocale } = useLocale()

  const [name, setName] = useState("")
  const [category, setCategory] = useState("")
  const [country, setCountry] = useState("")
  const [city, setCity] = useState("")
  const [expiry, setExpiry] = useState("")
  const [latIn, setLatIn] = useState("")
  const [lngIn, setLngIn] = useState("")
  const [addrHint, setAddrHint] = useState("")
  const [ipStatus, setIpStatus] = useState("")
  const [neighborhood, setNeighborhood] = useState("")
  const [coordError, setCoordError] = useState("")

  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  // Yiyecek türü, ağırlık ve beyan edilen değer (etki istatistiklerine girer).
  const [impactValues, setImpactValues] = useState<ImpactValues>(emptyImpactValues)
  // Açıklama, miktar, birim ve saklama koşulu (ortak bileşen yönetir).
  const [details, setDetails] = useState<ListingDetailValues>(emptyDetailValues)
  const toMessage = useErrorMessage()
  const [errors, setErrors] = useState<Record<string, string>>({})

  const perks = useMemo(
    () => [
      {
        icon: Leaf,
        title: t("shareForm.perk1Title"),
        description: t("shareForm.perk1Desc"),
        color: "from-primary to-secondary",
      },
      {
        icon: Building2,
        title: t("shareForm.perk2Title"),
        description: t("shareForm.perk2Desc"),
        color: "from-secondary to-accent",
      },
      {
        icon: Sparkles,
        title: t("shareForm.perk3Title"),
        description: t("shareForm.perk3Desc"),
        color: "from-accent to-primary",
      },
    ],
    [t]
  )

  const dateOptions = useMemo(
    () =>
      buildDateOptions(
        dateLocale,
        t("shareForm.tomorrow"),
        (n) => t("shareForm.daysSuffix", { days: n })
      ),
    [dateLocale, t]
  )

  /**
   * Haritadaki turuncu işaret (pickedLocation) ilan konumunun TEK kaynağıdır.
   * İşaret değişince (tıklama, sürükleme, GPS veya elle koordinat) enlem/boylam
   * kutuları güncellenir ve adres ters çözülerek ülke / şehir / mahalle doldurulur.
   * Nominatim'i yormamak için 700 ms beklenir; yeni bir nokta gelirse eski istek iptal edilir.
   */
  useEffect(() => {
    if (!pickedLocation) return
    setLatIn(pickedLocation.lat.toFixed(5))
    setLngIn(pickedLocation.lng.toFixed(5))
    setCoordError("")
    const controller = new AbortController()
    setAddrHint("…")
    const timer = window.setTimeout(async () => {
      const r = await reverseGeocode(pickedLocation, controller.signal)
      if (controller.signal.aborted) return
      if (!r) {
        setAddrHint("")
        return
      }
      if (r.country) setCountry(r.country)
      if (r.city) setCity(r.city)
      if (r.neighborhood) setNeighborhood(r.neighborhood)
      setAddrHint(r.label ? t("geo.addressFromMap", { label: r.label }) : "")
    }, 700)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [pickedLocation, t])

  /** Elle yazılan koordinatları doğrulayıp haritaya taşır. */
  const syncCoordsToMap = useCallback(() => {
    if (!latIn.trim() && !lngIn.trim()) return
    const lat = parseFloat(latIn.replace(",", "."))
    const lng = parseFloat(lngIn.replace(",", "."))
    if (Number.isNaN(lat) || Number.isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      setCoordError(t("geo.invalidCoords"))
      return
    }
    setCoordError("")
    if (pickedLocation && pickedLocation.lat === lat && pickedLocation.lng === lng) return
    setPickedLocation({ lat, lng })
  }, [latIn, lngIn, pickedLocation, setPickedLocation, t])

  /** IP yalnızca ülke/şehir ÖNERİR; koordinat girmez (IP konumu çoğu zaman hatalıdır). */
  const suggestCityFromIp = async () => {
    setIpStatus(t("shareForm.detecting"))
    const r = await guessCityFromIp()
    if (!r || (!r.country && !r.city)) {
      setIpStatus(t("shareForm.detectFailed"))
      return
    }
    if (r.country) setCountry(r.country)
    if (r.city) setCity(r.city)
    setIpStatus(t("shareForm.detected", { location: [r.city, r.country].filter(Boolean).join(", ") }))
  }

  /** Cihaz konumunu (GPS) ilan konumu olarak kullanır. */
  const locateListingWithDevice = async () => {
    const fix = await device.locate()
    if (fix) setPickedLocation({ lat: fix.lat, lng: fix.lng })
  }

  /** Haritayı "ilan konumu" moduna alır ve haritaya kaydırır. */
  const pickOnMap = () => {
    setMapClickMode("listing")
    document.getElementById("map")?.scrollIntoView({ behavior: "smooth" })
  }

  const validate = () => {
    const e: Record<string, string> = {}
    if (!name.trim()) e.name = t("shareForm.errName")
    if (!category) e.category = t("shareForm.errCategory")
    if (!country) e.country = t("shareForm.errCountry")
    if (!city.trim()) e.city = t("shareForm.errCity")
    if (!expiry) e.expiry = t("shareForm.errExpiry")
    const impact = parseImpactValues(impactValues)
    if (impact.errors.weight) e.weight = t("impactForm.errWeight")
    if (impact.errors.value) e.value = t("impactForm.errValue")
    if (!parseQuantity(details.quantity).ok) e.quantity = t("shareExtra.errQuantity")
    if (coordError) e.coords = coordError
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault()
    if (!validate()) return
    if (!user) {
      toast.message(t("shareForm.signInRequired"))
      return
    }
    setIsLoading(true)
    try {
      // Kaydedilen konum = haritadaki işaret (kutulardaki değerle senkron).
      const lat = pickedLocation?.lat ?? null
      const lng = pickedLocation?.lng ?? null
      const impact = parseImpactValues(impactValues)
      const { photoFailed } = await addListing({
        name: name.trim(),
        description: details.description.trim() || null,
        quantity: parseQuantity(details.quantity).value,
        unit: details.unit || null,
        storageConditions: details.storage || null,
        category,
        country,
        city: city.trim(),
        neighborhood: neighborhood.trim() || null,
        expiryDate: expiry,
        lat,
        lng,
        photoDataUrl: imagePreview,
        foodType: impactValues.foodType || null,
        weightKg: impact.weightKg,
        estimatedValueTry: impact.valueTry,
      })
      if (photoFailed) toast.warning(t("shareExtra.photoUploadFailed"))
      setIsSubmitted(true)
      setDetails(emptyDetailValues)
      setImpactValues(emptyImpactValues)
      setName("")
      setCategory("")
      setCountry("")
      setCity("")
      setNeighborhood("")
      setIpStatus("")
      device.reset()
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
        toast.message(t("shareForm.signInRequired"))
      } else {
        toast.error(toMessage(err))
      }
    } finally {
      setIsLoading(false)
    }
  }

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 512 * 1024) {
      toast.message(t("shareForm.photoTooLarge"))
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
              <span className="text-sm font-medium text-primary">{t("shareForm.badge")}</span>
            </motion.div>

            <h2 className="text-3xl lg:text-4xl font-bold mb-4 text-balance">
              {t("shareForm.title")}
            </h2>
            <p className="text-muted-foreground leading-relaxed mb-8">{t("shareForm.subtitle")}</p>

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
                <h3 className="text-xl font-bold">{t("shareForm.formTitle")}</h3>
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
                    <h4 className="text-2xl font-bold mb-2">{t("shareForm.thankYou")}</h4>
                    <p className="text-muted-foreground">{t("shareForm.thankYouDesc")}</p>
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
                          {t("shareForm.itemName")}
                        </label>
                        <input
                          type="text"
                          value={name}
                          maxLength={60}
                          onChange={(e) => setName(e.target.value)}
                          className={`w-full px-4 py-3 rounded-xl bg-background border ${
                            errors.name ? "border-destructive" : "border-border"
                          } focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all`}
                          placeholder={t("shareForm.itemPlaceholder")}
                        />
                        {errors.name && (
                          <p className="text-xs text-destructive">{errors.name}</p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                          {t("shareForm.category")}
                        </label>
                        <select
                          value={category}
                          onChange={(e) => setCategory(e.target.value)}
                          className={`w-full px-4 py-3 rounded-xl bg-background border ${
                            errors.category ? "border-destructive" : "border-border"
                          } focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all cursor-pointer`}
                        >
                          <option value="">{t("shareForm.selectCategory")}</option>
                          {CATEGORY_KEYS.map((c) => (
                            <option key={c} value={c}>
                              {categoryLabel(c)}
                            </option>
                          ))}
                        </select>
                        {errors.category && (
                          <p className="text-xs text-destructive">{errors.category}</p>
                        )}
                      </div>
                    </div>

                    <ListingDetailFields
                      value={details}
                      onChange={setDetails}
                      quantityError={errors.quantity}
                    />

                    <ListingImpactFields
                      category={category}
                      quantity={details.quantity}
                      unit={details.unit}
                      value={impactValues}
                      onChange={setImpactValues}
                      weightError={errors.weight}
                      valueError={errors.value}
                    />

                    <div className="grid sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                          {t("shareForm.country")}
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
                          <option value="">{t("shareForm.selectCountry")}</option>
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
                          {t("shareForm.city")}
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
                          placeholder={t("shareForm.cityPlaceholder")}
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

                    {/* İlan konumu: önce GPS veya haritadan seçim; IP yalnızca şehir önerir. */}
                    <fieldset className="space-y-3 rounded-xl border border-border p-4">
                      <legend className="px-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        <MapPin className="w-3 h-3 inline mr-1" />
                        {t("geo.modeListing")}
                      </legend>
                      <div className="grid sm:grid-cols-2 gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => void locateListingWithDevice()}
                          disabled={device.state.status === "locating"}
                        >
                          <Navigation className="w-4 h-4 mr-2" />
                          {device.state.status === "locating" ? t("geo.locating") : t("geo.useDevice")}
                        </Button>
                        <Button type="button" variant="outline" onClick={pickOnMap}>
                          <MapPin className="w-4 h-4 mr-2" />
                          {t("geo.pickOnMap")}
                        </Button>
                      </div>
                      <GeoStatus state={device.state} />
                      {!pickedLocation && device.state.status !== "locating" && (
                        <p className="text-xs text-muted-foreground">{t("geo.noLocationYet")}</p>
                      )}

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label htmlFor="share-lat" className="text-xs text-muted-foreground">{t("shareForm.latitude")}</label>
                          <input
                            id="share-lat"
                            type="text"
                            inputMode="decimal"
                            value={latIn}
                            onChange={(e) => setLatIn(e.target.value)}
                            onBlur={syncCoordsToMap}
                            className={`w-full px-3 py-2 rounded-xl bg-background border ${coordError ? "border-destructive" : "border-border"} focus:border-primary outline-none`}
                          />
                        </div>
                        <div className="space-y-1">
                          <label htmlFor="share-lng" className="text-xs text-muted-foreground">{t("shareForm.longitude")}</label>
                          <input
                            id="share-lng"
                            type="text"
                            inputMode="decimal"
                            value={lngIn}
                            onChange={(e) => setLngIn(e.target.value)}
                            onBlur={syncCoordsToMap}
                            className={`w-full px-3 py-2 rounded-xl bg-background border ${coordError ? "border-destructive" : "border-border"} focus:border-primary outline-none`}
                          />
                        </div>
                      </div>
                      {coordError && <p className="text-xs text-destructive">{coordError}</p>}
                      {addrHint && <p className="text-xs text-primary">{addrHint}</p>}
                      <p className="text-xs text-muted-foreground">🔒 {t("shareExtra.locationPrivacy")}</p>
                      {pickedLocation && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-destructive"
                          onClick={() => {
                            setPickedLocation(null)
                            setLatIn("")
                            setLngIn("")
                            setAddrHint("")
                            setCoordError("")
                            device.reset()
                          }}
                        >
                          {t("shareForm.clearMap")}
                        </Button>
                      )}
                    </fieldset>

                    <div className="space-y-2">
                      <label htmlFor="share-neighborhood" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        {t("geo.neighborhood")}
                      </label>
                      <input
                        id="share-neighborhood"
                        type="text"
                        value={neighborhood}
                        maxLength={80}
                        onChange={(e) => setNeighborhood(e.target.value)}
                        placeholder={t("geo.neighborhoodPlaceholder")}
                        className="w-full px-4 py-3 rounded-xl bg-background border border-border focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <Button type="button" variant="ghost" size="sm" onClick={() => void suggestCityFromIp()}>
                        {t("geo.ipButton")}
                      </Button>
                      <p className="text-xs text-muted-foreground">{ipStatus || t("geo.ipHint")}</p>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                          <Calendar className="w-3 h-3" />
                          {t("shareForm.bestBefore")}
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
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                        <Camera className="w-3 h-3" />
                        {t("shareForm.photo")}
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
                            {t("shareForm.upload")}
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
                            {t("shareForm.submit")}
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
