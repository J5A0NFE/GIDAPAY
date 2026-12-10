"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Award, LogOut, Pencil, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useAuthContext } from "@/contexts/auth-context"
import { useFoodShare } from "@/contexts/food-share-context"
import { useLocale } from "@/contexts/locale-context"
import { useErrorMessage } from "@/hooks/use-error-message"
import { useMyReservations } from "@/hooks/use-my-reservations"
import { fetchListingsByOwner } from "@/lib/api/listings"
import { USERNAME_PATTERN, updateAccountType, updateUsername } from "@/lib/api/profiles"
import type { AccountType } from "@/lib/types/food-share"
import { ProfileImpact } from "./profile-impact"
import type { Listing, Reservation } from "@/lib/types/food-share"
import { categoryEmoji, fmtDateShort } from "@/lib/utils/food-share"
import { canOwnerChangeStatus, effectiveListingStatus, isListingLocked } from "@/lib/utils/listing-status"
import { ListingEditDialog } from "./listing-edit-dialog"
import { ListingStatusBadge, ReservationStatusBadge } from "./status-badge"
import { SignInRequired } from "./sign-in-required"

/**
 * Profilim sayfası:
 *  - Kullanıcı bilgileri ve kullanıcı adı düzenleme
 *  - Özet sayılar (ilan, verilen, alınan)
 *  - Aktif rezervasyonlar ve tamamlanan işlemler (özet; ayrıntı Rezervasyonlarım'da)
 *  - İlanlarım / ilan geçmişi: tüm durumlar, düzenle / yayından kaldır / sil
 */
export function ProfileView() {
  const { user, profile, loading: authLoading, refreshProfile, signOut } = useAuthContext()
  const { changeListingStatus, deleteListing, dataVersion } = useFoodShare()
  const { t, dateLocale, categoryLabel } = useLocale()
  const toMessage = useErrorMessage()
  const { reservations, userId } = useMyReservations()

  const [myListings, setMyListings] = useState<Listing[]>([])
  const [listingsLoading, setListingsLoading] = useState(true)
  const [listingsError, setListingsError] = useState<string | null>(null)
  const [editTarget, setEditTarget] = useState<Listing | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const [username, setUsername] = useState("")
  const [savingName, setSavingName] = useState(false)
  const [nameError, setNameError] = useState("")

  useEffect(() => {
    if (profile?.username) setUsername(profile.username)
  }, [profile?.username])

  const loadListings = useCallback(async () => {
    if (!userId) return
    setListingsLoading(true)
    setListingsError(null)
    try {
      setMyListings(await fetchListingsByOwner(userId))
    } catch (e) {
      setListingsError(e instanceof Error ? e.message : String(e))
    } finally {
      setListingsLoading(false)
    }
  }, [userId])

  useEffect(() => {
    void loadListings()
  }, [loadListings, dataVersion])

  // Rezervasyonları profil özetleri için gruplar.
  const summary = useMemo(() => {
    const active = reservations.filter((r) => r.status === "pending" || r.status === "confirmed")
    const completed = reservations.filter((r) => r.status === "completed")
    return {
      active,
      completed,
      given: completed.filter((r) => r.ownerId === userId).length,
      received: completed.filter((r) => r.requesterId === userId).length,
    }
  }, [reservations, userId])

  if (authLoading) {
    return <Frame title={t("profile.title")}><p className="text-muted-foreground">{t("common.loading")}</p></Frame>
  }
  if (!user || !userId) {
    return <Frame title={t("profile.title")}><SignInRequired /></Frame>
  }

  const saveName = async () => {
    const next = username.trim()
    if (!USERNAME_PATTERN.test(next)) {
      setNameError(t("profile.usernameInvalid"))
      return
    }
    setNameError("")
    setSavingName(true)
    try {
      await updateUsername(userId, next)
      await refreshProfile()
      toast.success(t("profile.toastSaved"))
    } catch (e) {
      setNameError(toMessage(e))
    } finally {
      setSavingName(false)
    }
  }

  const saveAccountType = async (next: AccountType) => {
    try {
      await updateAccountType(userId, next)
      await refreshProfile()
      toast.success(t("accountType.saved"))
    } catch (e) {
      toast.error(toMessage(e))
    }
  }

  const runListingAction = async (id: string, fn: () => Promise<void>, successKey: string) => {
    setBusyId(id)
    try {
      await fn()
      toast.success(t(successKey))
    } catch (e) {
      toast.error(toMessage(e))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <Frame title={t("profile.title")}>
      {/* Kullanıcı bilgileri */}
      <div className="glass rounded-2xl p-5 sm:p-6 mb-8 grid gap-6 md:grid-cols-[1fr_auto]">
        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label htmlFor="profile-username" className="text-xs font-semibold text-muted-foreground">
                {t("profile.username")}
              </label>
              <div className="flex gap-2">
                <Input
                  id="profile-username"
                  value={username}
                  maxLength={30}
                  onChange={(e) => setUsername(e.target.value)}
                  aria-invalid={!!nameError}
                />
                <Button
                  onClick={() => void saveName()}
                  disabled={savingName || username.trim() === profile?.username}
                >
                  {savingName ? t("common.saving") : t("common.save")}
                </Button>
              </div>
              <p className={`text-xs ${nameError ? "text-destructive" : "text-muted-foreground"}`}>
                {nameError || t("profile.usernameRule")}
              </p>
            </div>
            <div className="space-y-1">
              <label htmlFor="profile-email" className="text-xs font-semibold text-muted-foreground">
                {t("profile.email")}
              </label>
              <Input id="profile-email" value={user.email ?? ""} disabled className="bg-muted/50" />
              {profile?.created_at && (
                <p className="text-xs text-muted-foreground">
                  {t("profile.memberSince", { date: fmtDateShort(profile.created_at.slice(0, 10), dateLocale) })}
                </p>
              )}
            </div>
          </div>
          <div className="space-y-1 max-w-sm">
            <label htmlFor="profile-account-type" className="text-xs font-semibold text-muted-foreground">
              {t("accountType.label")}
            </label>
            <select
              id="profile-account-type"
              value={profile?.accountType ?? "individual"}
              onChange={(e) => void saveAccountType(e.target.value as AccountType)}
              className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm"
            >
              {(["individual", "business", "charity"] as const).map((k) => (
                <option key={k} value={k}>{t(`accountType.${k}`)}</option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground">{t("accountType.hint")}</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => void signOut()}>
            <LogOut className="w-4 h-4 mr-1" />
            {t("profile.signOut")}
          </Button>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-1 gap-3 md:min-w-40 content-start">
          <Stat icon={<Award className="w-4 h-4" />} label={t("profile.score")} value={profile?.score ?? 0} />
          <Stat label={t("profile.statListings")} value={myListings.length} />
        </div>
      </div>

      {/* Etki özeti ve unvanlar */}
      <ProfileImpact userId={userId} />

      {/* Aktif rezervasyonlar */}
      <SectionTitle title={t("profile.activeReservations")}>
        <Button variant="link" asChild className="px-0">
          <Link href="/rezervasyonlarim">{t("profile.goReservations")} →</Link>
        </Button>
      </SectionTitle>
      <ReservationSummaryList
        items={summary.active}
        userId={userId}
        empty={t("profile.noActive")}
      />

      {/* Tamamlanan işlemler */}
      <SectionTitle title={t("profile.completed")} />
      <ReservationSummaryList items={summary.completed} userId={userId} empty={t("profile.noCompleted")} />

      {/* İlanlarım ve ilan geçmişi */}
      <SectionTitle id="my-listings" title={`${t("profile.myListings")} / ${t("profile.history")}`} />
      {listingsLoading ? (
        <div className="h-24 rounded-2xl bg-muted/40 animate-pulse" aria-busy="true" />
      ) : listingsError ? (
        <div className="text-sm text-destructive" role="alert">
          {listingsError}{" "}
          <Button variant="link" onClick={() => void loadListings()}>{t("common.retry")}</Button>
        </div>
      ) : myListings.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          {t("profile.noListings")}{" "}
          <Link href="/#add" className="text-primary underline">{t("nav.shareFood")}</Link>
        </p>
      ) : (
        <ul className="space-y-3">
          {myListings.map((l) => {
            const status = effectiveListingStatus(l)
            const locked = isListingLocked(l.status)
            const busy = busyId === l.id
            return (
              <li key={l.id} className="glass rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <span className="text-2xl" aria-hidden>{categoryEmoji(l.category)}</span>
                  <div className="min-w-0">
                    <Link href={`/ilan/${encodeURIComponent(l.id)}`} className="font-semibold hover:underline truncate block">
                      {l.name}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {categoryLabel(l.category)} · {fmtDateShort(l.createdAt.slice(0, 10), dateLocale)} →{" "}
                      {fmtDateShort(l.expiryDate, dateLocale)}
                    </p>
                  </div>
                  <ListingStatusBadge status={status} className="ml-auto shrink-0" />
                </div>
                {!locked && (
                  <div className="flex gap-2 flex-wrap">
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => setEditTarget(l)}>
                      <Pencil className="w-3.5 h-3.5 mr-1" />
                      {t("common.edit")}
                    </Button>
                    {canOwnerChangeStatus(status, "cancelled", l.expiryDate) && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => void runListingAction(l.id, () => changeListingStatus(l.id, "cancelled"), "profile.toastStatus")}
                      >
                        {t("profile.cancelListing")}
                      </Button>
                    )}
                    {canOwnerChangeStatus(status, "available", l.expiryDate) && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => void runListingAction(l.id, () => changeListingStatus(l.id, "available"), "profile.toastStatus")}
                      >
                        {t("profile.relist")}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-destructive/40 text-destructive hover:bg-destructive/10"
                      disabled={busy}
                      onClick={() => {
                        if (!confirm(t("profile.deleteConfirm"))) return
                        void runListingAction(l.id, () => deleteListing(l), "profile.toastDeleted")
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5 mr-1" />
                      {t("common.delete")}
                    </Button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <ListingEditDialog listing={editTarget} onOpenChange={(v) => !v && setEditTarget(null)} />
    </Frame>
  )
}

function ReservationSummaryList({ items, userId, empty }: { items: Reservation[]; userId: string; empty: string }) {
  const { t, dateLocale } = useLocale()
  if (items.length === 0) return <p className="text-muted-foreground text-sm mb-8">{empty}</p>
  return (
    <ul className="space-y-2 mb-8">
      {items.slice(0, 10).map((r) => {
        const isOwner = r.ownerId === userId
        const other = (isOwner ? r.requesterUsername : r.ownerUsername) ?? "?"
        return (
          <li key={r.id} className="flex items-center gap-3 rounded-xl border border-border bg-background/60 px-4 py-3 text-sm">
            <span className="flex-1 min-w-0 truncate">
              <strong>{r.listing?.name ?? t("reservations.listingDeleted")}</strong>
              <span className="text-muted-foreground">
                {" · "}
                {isOwner ? t("profile.gave", { name: other }) : t("profile.received", { name: other })}
                {" · "}
                {fmtDateShort((r.completedAt ?? r.createdAt).slice(0, 10), dateLocale)}
              </span>
            </span>
            <ReservationStatusBadge status={r.status} />
          </li>
        )
      })}
    </ul>
  )
}

function Stat({ label, value, icon }: { label: string; value: number; icon?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-border bg-background/60 px-4 py-3">
      <p className="text-xs text-muted-foreground flex items-center gap-1">{icon}{label}</p>
      <p className="text-2xl font-bold text-primary">{value}</p>
    </div>
  )
}

function SectionTitle({ title, id, children }: { title: string; id?: string; children?: React.ReactNode }) {
  return (
    <div id={id} className="flex items-center justify-between gap-2 mb-3 scroll-mt-28">
      <h2 className="text-xl font-bold">{title}</h2>
      {children}
    </div>
  )
}

function Frame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="pt-28 pb-16 lg:pt-32">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl lg:text-4xl font-bold mb-8">{title}</h1>
        {children}
      </div>
    </section>
  )
}
