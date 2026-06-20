"use client"

import { useEffect, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Search, Filter, Grid3X3, List, Leaf, ChevronDown } from "lucide-react"
import { FoodCard } from "./food-card"
import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { useFoodShare } from "@/contexts/food-share-context"
import { useAuthContext } from "@/contexts/auth-context"
import { CATEGORY_KEYS, COUNTRIES } from "@/lib/constants/food-share"
import { useLocale } from "@/contexts/locale-context"
import { ReviewDialog } from "./review-dialog"
import { ChatDialog } from "./chat-dialog"
import { toast } from "sonner"
import type { Listing } from "@/lib/types/food-share"

export function FoodListings() {
  const {
    filteredListings,
    filters,
    setFilters,
    reserveListingById,
    deleteListingById,
    userLat,
    userLng,
  } = useFoodShare()
  const { user, profile } = useAuthContext()
  const { t, categoryLabel } = useLocale()

  const [viewMode, setViewMode] = useState<"grid" | "list">("grid")

  const statusFilters = [
    { key: "all" as const, label: t("listings.all") },
    { key: "available" as const, label: t("listings.available") },
    { key: "reserved" as const, label: t("listings.reserved") },
  ]

  const selectedCategory = filters.category || ""
  const selectedStatus =
    filters.status === "available"
      ? "available"
      : filters.status === "reserved"
        ? "reserved"
        : "all"

  const [requestOpen, setRequestOpen] = useState(false)
  const [pendingListing, setPendingListing] = useState<Listing | null>(null)

  const [reviewOpen, setReviewOpen] = useState(false)
  const [reviewTarget, setReviewTarget] = useState<Listing | null>(null)

  const [chatOpen, setChatOpen] = useState(false)
  const [chatTarget, setChatTarget] = useState<Listing | null>(null)

  const resetFilters = () => {
    setFilters({
      search: "",
      country: "",
      city: "",
      category: "",
      status: "",
      scope: "",
    })
  }

  const confirmRequest = async () => {
    if (!pendingListing) return
    try {
      await reserveListingById(pendingListing.id)
      toast.success(t("listings.toastReserved"))
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : t("listings.toastFailed"))
    }
    setPendingListing(null)
    setRequestOpen(false)
  }

  const handleDelete = async (id: string) => {
    if (!confirm(t("listings.deleteConfirm"))) return
    const ok = await deleteListingById(id)
    if (ok) toast.success(t("listings.toastDeleted"))
    else toast.error(t("listings.toastDeleteFailed"))
  }

  const handleShare = async (id: string, name: string) => {
    const url = `${typeof window !== "undefined" ? window.location.origin : ""}${typeof window !== "undefined" ? window.location.pathname : ""}?listing=${id}`
    if (navigator.share) {
      try {
        await navigator.share({ title: t("brand.shareTitle", { name }), url })
      } catch {
        /* user cancelled */
      }
    } else {
      await navigator.clipboard.writeText(url)
      toast.message(t("listings.toastLinkCopied"))
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const sid = params.get("listing")
    if (!sid) return
    const timer = window.setTimeout(() => {
      const el = document.getElementById(`listing-${sid}`)
      el?.scrollIntoView({ behavior: "smooth", block: "center" })
      el?.classList.add("ring-2", "ring-primary", "ring-offset-2")
      window.setTimeout(() => {
        el?.classList.remove("ring-2", "ring-primary", "ring-offset-2")
      }, 3000)
    }, 400)
    return () => window.clearTimeout(timer)
  }, [filteredListings])

  const openRequest = (p: Listing) => {
    if (!user) {
      toast.message(t("listings.toastSignInRequest"))
      return
    }
    setPendingListing(p)
    setRequestOpen(true)
  }

  const openReview = (p: Listing) => {
    if (!user) {
      toast.message(t("listings.toastSignInReview"))
      return
    }
    setReviewTarget(p)
    setReviewOpen(true)
  }

  const openChat = (p: Listing) => {
    if (!user) {
      toast.message(t("listings.toastSignInMessage"))
      return
    }
    setChatTarget(p)
    setChatOpen(true)
  }

  const scopeFilters = user
    ? [
        { key: "" as const, label: t("listings.scopeAll") },
        { key: "mine" as const, label: t("listings.scopeMine") },
        { key: "reserved_by_me" as const, label: t("listings.scopeReserved") },
      ]
    : []

  const categories = [{ value: "", label: t("listings.allCategories") }, ...CATEGORY_KEYS.map((c) => ({ value: c, label: categoryLabel(c) }))]

  return (
    <section id="listings" className="py-16 lg:py-24 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mb-8"
        >
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 mb-6">
            <div>
              <motion.div
                initial={{ scale: 0 }}
                whileInView={{ scale: 1 }}
                viewport={{ once: true }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-4"
              >
                <Leaf className="w-4 h-4 text-primary" />
                <span className="text-sm font-medium text-primary">{t("listings.badge")}</span>
              </motion.div>
              <h2 className="text-3xl lg:text-4xl font-bold">{t("listings.title")}</h2>
            </div>
            <motion.span
              initial={{ scale: 0 }}
              whileInView={{ scale: 1 }}
              viewport={{ once: true }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-secondary/20 border border-secondary/30 text-sm font-semibold text-secondary"
            >
              {t("listings.count", { count: filteredListings.length })}
            </motion.span>
          </div>

          <div className="glass rounded-2xl p-4 lg:p-6 space-y-4">
            <div className="flex flex-col lg:flex-row gap-4 flex-wrap">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <input
                  type="text"
                  placeholder={t("listings.search")}
                  value={filters.search}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, search: e.target.value }))
                  }
                  className="w-full pl-12 pr-4 py-3 rounded-xl bg-background border border-border focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                />
              </div>

              <div className="relative min-w-[160px]">
                <select
                  value={filters.country}
                  onChange={(e) =>
                    setFilters((f) => ({
                      ...f,
                      country: e.target.value,
                      city: "",
                    }))
                  }
                  className="appearance-none w-full lg:w-48 px-4 py-3 pr-10 rounded-xl bg-background border border-border focus:border-primary outline-none cursor-pointer"
                >
                  <option value="">{t("listings.allCountries")}</option>
                  {Object.keys(COUNTRIES)
                    .sort()
                    .map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                </select>
                <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
              </div>

              <div className="relative min-w-[160px]">
                <select
                  value={filters.city}
                  onChange={(e) => setFilters((f) => ({ ...f, city: e.target.value }))}
                  className="appearance-none w-full lg:w-48 px-4 py-3 pr-10 rounded-xl bg-background border border-border focus:border-primary outline-none cursor-pointer"
                >
                  <option value="">{t("listings.allCities")}</option>
                  {(COUNTRIES[filters.country] || []).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
              </div>

              <div className="relative min-w-[160px]">
                <select
                  value={selectedCategory}
                  onChange={(e) => {
                    setFilters((f) => ({
                      ...f,
                      category: e.target.value,
                    }))
                  }}
                  className="appearance-none w-full lg:w-48 px-4 py-3 pr-10 rounded-xl bg-background border border-border focus:border-primary outline-none cursor-pointer"
                >
                  {categories.map((cat) => (
                    <option key={cat.value || "all"} value={cat.value}>
                      {cat.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
              </div>

              {scopeFilters.length > 0 && (
                <div className="flex gap-2 flex-wrap w-full">
                  {scopeFilters.map((scope) => (
                    <motion.button
                      key={scope.key || "all"}
                      type="button"
                      onClick={() =>
                        setFilters((f) => ({
                          ...f,
                          scope: scope.key,
                        }))
                      }
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                        filters.scope === scope.key
                          ? "bg-secondary text-secondary-foreground shadow-md"
                          : "bg-muted hover:bg-muted/80 text-muted-foreground"
                      }`}
                    >
                      {scope.label}
                    </motion.button>
                  ))}
                </div>
              )}

              <div className="flex gap-2 flex-wrap">
                {statusFilters.map((status) => (
                  <motion.button
                    key={status.key}
                    type="button"
                    onClick={() =>
                      setFilters((f) => ({
                        ...f,
                        status: status.key === "all" ? "" : status.key,
                      }))
                    }
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                      selectedStatus === status.key
                        ? "bg-primary text-primary-foreground shadow-lg shadow-primary/30"
                        : "bg-muted hover:bg-muted/80 text-muted-foreground"
                    }`}
                  >
                    {status.label}
                  </motion.button>
                ))}
              </div>

              <div className="flex gap-1 p-1 bg-muted rounded-xl">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  className={`p-2 rounded-lg transition-all ${
                    viewMode === "grid" ? "bg-background shadow" : ""
                  }`}
                >
                  <Grid3X3 className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  className={`p-2 rounded-lg transition-all ${
                    viewMode === "list" ? "bg-background shadow" : ""
                  }`}
                >
                  <List className="w-5 h-5" />
                </button>
              </div>

              <Button variant="outline" onClick={resetFilters} className="rounded-xl">
                <Filter className="w-4 h-4 mr-2" />
                {t("listings.reset")}
              </Button>
            </div>
          </div>
        </motion.div>

        <AnimatePresence mode="wait">
          {filteredListings.length > 0 ? (
            <motion.div
              key="listings"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={`grid gap-6 ${
                viewMode === "grid"
                  ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
                  : "grid-cols-1"
              }`}
            >
              {filteredListings.map((listing, index) => (
                <FoodCard
                  key={listing.id}
                  listing={listing}
                  index={index}
                  userLat={userLat}
                  userLng={userLng}
                  currentUserId={user?.id ?? null}
                  onRequest={() => openRequest(listing)}
                  onReview={() => openReview(listing)}
                  onChat={() => openChat(listing)}
                  onDelete={() => void handleDelete(listing.id)}
                  onShare={() => void handleShare(listing.id, listing.name)}
                />
              ))}
            </motion.div>
          ) : (
            <motion.div
              key="empty"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="text-center py-16"
            >
              <div className="text-6xl mb-4">🌾</div>
              <h3 className="text-xl font-bold mb-2">{t("listings.emptyTitle")}</h3>
              <p className="text-muted-foreground mb-6">{t("listings.emptyDesc")}</p>
              <Button
                onClick={() =>
                  document.getElementById("add")?.scrollIntoView({ behavior: "smooth" })
                }
                className="rounded-xl bg-gradient-to-r from-primary to-secondary"
              >
                {t("listings.emptyCta")}
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AlertDialog open={requestOpen} onOpenChange={setRequestOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("listings.requestTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("listings.requestDesc", { name: pendingListing?.name ?? "" })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setPendingListing(null)}>
              {t("listings.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction onClick={() => void confirmRequest()}>
              {t("listings.confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ReviewDialog
        open={reviewOpen}
        onOpenChange={setReviewOpen}
        listingId={reviewTarget?.id ?? null}
        listingName={reviewTarget?.name ?? ""}
        userId={user?.id ?? null}
      />

      <ChatDialog
        open={chatOpen}
        onOpenChange={setChatOpen}
        listingId={chatTarget?.id ?? null}
        listingName={chatTarget?.name ?? ""}
        ownerId={chatTarget?.ownerId ?? null}
        currentUserId={user?.id ?? null}
        senderUsername={profile?.username ?? null}
        initialCounterpartId={
          chatTarget && user
            ? user.id === chatTarget.ownerId
              ? chatTarget.reservedById
              : chatTarget.ownerId
            : null
        }
        isOwner={!!chatTarget && !!user && user.id === chatTarget.ownerId}
        reservedById={chatTarget?.reservedById ?? null}
      />
    </section>
  )
}
