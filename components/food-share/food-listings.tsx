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
import { ReviewDialog } from "./review-dialog"
import { ChatDialog } from "./chat-dialog"
import { toast } from "sonner"
import type { Listing } from "@/lib/types/food-share"

const statusFilters = ["All", "Available", "Reserved"] as const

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

  const [viewMode, setViewMode] = useState<"grid" | "list">("grid")

  const selectedCategory = filters.category || "All"
  const selectedStatus: (typeof statusFilters)[number] =
    filters.status === "available"
      ? "Available"
      : filters.status === "reserved"
        ? "Reserved"
        : "All"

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
    })
  }

  const confirmRequest = async () => {
    if (!pendingListing) return
    try {
      await reserveListingById(pendingListing.id)
      toast.success("Item reserved!")
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed")
    }
    setPendingListing(null)
    setRequestOpen(false)
  }

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this listing?")) return
    const ok = await deleteListingById(id)
    if (ok) toast.success("Listing deleted")
    else toast.error("Could not delete")
  }

  const handleShare = async (id: string, name: string) => {
    const url = `${typeof window !== "undefined" ? window.location.origin : ""}${typeof window !== "undefined" ? window.location.pathname : ""}?listing=${id}`
    if (navigator.share) {
      try {
        await navigator.share({ title: `FoodShare — ${name}`, url })
      } catch {
        /* user cancelled */
      }
    } else {
      await navigator.clipboard.writeText(url)
      toast.message("Link copied")
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const sid = params.get("listing")
    if (!sid) return
    const t = window.setTimeout(() => {
      const el = document.getElementById(`listing-${sid}`)
      el?.scrollIntoView({ behavior: "smooth", block: "center" })
      el?.classList.add("ring-2", "ring-primary", "ring-offset-2")
      window.setTimeout(() => {
        el?.classList.remove("ring-2", "ring-primary", "ring-offset-2")
      }, 3000)
    }, 400)
    return () => window.clearTimeout(t)
  }, [filteredListings])

  const openRequest = (p: Listing) => {
    if (!user) {
      toast.message("Please sign in to request items")
      return
    }
    setPendingListing(p)
    setRequestOpen(true)
  }

  const openReview = (p: Listing) => {
    if (!user) {
      toast.message("Please sign in to leave a review")
      return
    }
    setReviewTarget(p)
    setReviewOpen(true)
  }

  const openChat = (p: Listing) => {
    if (!user) {
      toast.message("Please sign in to message")
      return
    }
    if (user.id === p.ownerId) {
      toast.message("You cannot message your own listing")
      return
    }
    setChatTarget(p)
    setChatOpen(true)
  }

  const categories = ["All", ...CATEGORY_KEYS]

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
                <span className="text-sm font-medium text-primary">Available Items</span>
              </motion.div>
              <h2 className="text-3xl lg:text-4xl font-bold">Active Listings</h2>
            </div>
            <motion.span
              initial={{ scale: 0 }}
              whileInView={{ scale: 1 }}
              viewport={{ once: true }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-secondary/20 border border-secondary/30 text-sm font-semibold text-secondary"
            >
              {filteredListings.length} listings
            </motion.span>
          </div>

          <div className="glass rounded-2xl p-4 lg:p-6 space-y-4">
            <div className="flex flex-col lg:flex-row gap-4 flex-wrap">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search items..."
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
                  <option value="">All countries</option>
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
                  <option value="">All cities</option>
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
                    const v = e.target.value
                    setFilters((f) => ({
                      ...f,
                      category: v === "All" ? "" : v,
                    }))
                  }}
                  className="appearance-none w-full lg:w-48 px-4 py-3 pr-10 rounded-xl bg-background border border-border focus:border-primary outline-none cursor-pointer"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat === "All" ? "All categories" : cat}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
              </div>

              <div className="flex gap-2 flex-wrap">
                {statusFilters.map((status) => (
                  <motion.button
                    key={status}
                    type="button"
                    onClick={() =>
                      setFilters((f) => ({
                        ...f,
                        status:
                          status === "All"
                            ? ""
                            : status === "Available"
                              ? "available"
                              : "reserved",
                      }))
                    }
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                      selectedStatus === status
                        ? "bg-primary text-primary-foreground shadow-lg shadow-primary/30"
                        : "bg-muted hover:bg-muted/80 text-muted-foreground"
                    }`}
                  >
                    {status}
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
                Reset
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
              <h3 className="text-xl font-bold mb-2">No listings yet</h3>
              <p className="text-muted-foreground mb-6">
                Be the first in your area to share surplus food.
              </p>
              <Button
                onClick={() =>
                  document.getElementById("add")?.scrollIntoView({ behavior: "smooth" })
                }
                className="rounded-xl bg-gradient-to-r from-primary to-secondary"
              >
                Share your first item
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AlertDialog open={requestOpen} onOpenChange={setRequestOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Request item</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to request &quot;{pendingListing?.name}&quot;? It will be
              marked as reserved.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setPendingListing(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void confirmRequest()}>Confirm</AlertDialogAction>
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
      />
    </section>
  )
}
