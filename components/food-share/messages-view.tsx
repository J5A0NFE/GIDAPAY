"use client"

/**
 * Mesajlar sayfası (/mesajlar).
 *
 * Solda sohbet listesi (ilan + kişi, son mesaj, okunmamış sayısı, rezervasyon
 * durumu), sağda seçili sohbet. Telefonda ikisi aynı anda sığmadığı için ya
 * liste ya sohbet gösterilir; "Sohbetler" düğmesi listeye döner.
 *
 * Seçili sohbet adres çubuğunda tutulur (?listing=<ilan>&with=<kullanıcı>);
 * böylece ilan kartı, ilan detayı ve rezervasyon kartı doğrudan doğru
 * sohbeti açabilir. ?listing=<ilan> tek başına verilirse yalnızca o ilanın
 * sohbetleri listelenir (ilan sahibinin "Mesajlar" düğmesi).
 */
import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { AlertCircle, MessageCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useAuthContext } from "@/contexts/auth-context"
import { useFoodShare } from "@/contexts/food-share-context"
import { useIncomingMessages, useInbox } from "@/contexts/inbox-context"
import { useLocale } from "@/contexts/locale-context"
import { fetchListingById } from "@/lib/api/listings"
import { fetchConversations, conversationKey, type Conversation } from "@/lib/api/messages"
import { fetchProfile } from "@/lib/api/profiles"
import { categoryEmoji } from "@/lib/utils/food-share"
import { ChatThread } from "./chat-thread"
import { ReservationStatusBadge } from "./status-badge"
import { SignInRequired } from "./sign-in-required"

export function MessagesView() {
  const { user, loading: authLoading } = useAuthContext()
  const { dataVersion } = useFoodShare()
  const { refreshUnread } = useInbox()
  const { t, dateLocale } = useLocale()
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const userId = user?.id ?? null

  const selListing = params.get("listing")
  const selWith = params.get("with")

  const [conversations, setConversations] = useState<Conversation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // Henüz mesajı olmayan yeni bir sohbet (ilan sayfasından "Mesaj" ile açıldı).
  const [draft, setDraft] = useState<Conversation | null>(null)

  const load = useCallback(async () => {
    if (!userId) return
    setError(null)
    try {
      setConversations(await fetchConversations())
    } catch (e) {
      console.error("fetchConversations", e)
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    void load()
  }, [load, dataVersion])

  // Yeni mesaj gelince listeyi (son mesaj, okunmamış sayıları) tazele.
  useIncomingMessages(() => void load())

  const selected = useMemo(() => {
    if (!selListing || !selWith) return null
    return (
      conversations.find((c) => c.listingId === selListing && c.otherId === selWith) ??
      (draft && draft.listingId === selListing && draft.otherId === selWith ? draft : null)
    )
  }, [conversations, draft, selListing, selWith])

  // Listede olmayan bir sohbet seçildiyse (ilk mesaj yazılacak), başlık için
  // ilan ve kişi bilgisini ayrıca getir.
  useEffect(() => {
    if (!selListing || !selWith || !userId || loading) return
    if (conversations.some((c) => c.listingId === selListing && c.otherId === selWith)) return
    let cancelled = false
    ;(async () => {
      const [listing, prof] = await Promise.all([
        fetchListingById(selListing).catch(() => null),
        fetchProfile(selWith),
      ])
      if (cancelled) return
      setDraft({
        listingId: selListing,
        otherId: selWith,
        otherUsername: prof?.username ?? null,
        listingName: listing?.name ?? null,
        listingPhoto: listing?.photo ?? null,
        listingStatus: listing?.status ?? null,
        listingOwnerId: listing?.ownerId ?? null,
        lastContent: "",
        lastSenderId: "",
        lastAt: new Date().toISOString(),
        unreadCount: 0,
        reservationId: null,
        reservationStatus: null,
      })
    })()
    return () => {
      cancelled = true
    }
  }, [selListing, selWith, userId, loading, conversations])

  // Görünen liste: ilan filtresi uygulanır; henüz mesajı olmayan yeni sohbet en üstte gösterilir.
  const visible = useMemo(() => {
    const base = selListing && !selWith ? conversations.filter((c) => c.listingId === selListing) : conversations
    const draftIsNew =
      draft && selWith && !base.some((c) => c.listingId === draft.listingId && c.otherId === draft.otherId)
    return draftIsNew ? [draft, ...base] : base
  }, [conversations, draft, selListing, selWith])

  const open = (c: Conversation) => {
    const q = new URLSearchParams({ listing: c.listingId, with: c.otherId })
    router.replace(`${pathname}?${q.toString()}`, { scroll: false })
  }
  const closeThread = () => router.replace(pathname, { scroll: false })

  const onThreadChanged = useCallback(() => {
    void load()
    void refreshUnread()
  }, [load, refreshUnread])

  if (authLoading) return <Frame><p className="text-muted-foreground">{t("common.loading")}</p></Frame>
  if (!user || !userId) return <Frame><SignInRequired /></Frame>

  const fmtTime = (iso: string) => {
    const d = new Date(iso)
    const sameDay = d.toDateString() === new Date().toDateString()
    return sameDay
      ? d.toLocaleTimeString(dateLocale, { hour: "2-digit", minute: "2-digit" })
      : d.toLocaleDateString(dateLocale, { day: "numeric", month: "short" })
  }

  const threadOpen = !!(selListing && selWith)

  return (
    <Frame>
      <div className="glass rounded-2xl overflow-hidden grid md:grid-cols-[320px_1fr] h-[calc(100dvh-12rem)] min-h-[480px]">
        {/* Sohbet listesi */}
        <aside className={`border-r border-border flex flex-col min-h-0 ${threadOpen ? "hidden md:flex" : "flex"}`}>
          {selListing && !selWith && (
            <div className="px-4 py-2 text-xs border-b border-border flex items-center justify-between gap-2">
              <span className="text-muted-foreground">{t("chat.filteredByListing")}</span>
              <button type="button" className="text-primary font-medium" onClick={closeThread}>
                {t("chat.showAll")}
              </button>
            </div>
          )}
          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="p-3 space-y-2" aria-busy="true">
                {[0, 1, 2, 3].map((i) => <div key={i} className="h-16 rounded-xl bg-muted/50 animate-pulse" />)}
              </div>
            ) : error ? (
              <div className="p-6 text-center space-y-3" role="alert">
                <AlertCircle className="w-6 h-6 text-destructive mx-auto" />
                <p className="text-sm text-muted-foreground">{t("chat.loadFailed")}</p>
                <Button size="sm" variant="outline" onClick={() => void load()}>{t("common.retry")}</Button>
              </div>
            ) : visible.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted-foreground">
                <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                {t("chat.noConversations")}
              </div>
            ) : (
              <ul>
                {visible.map((c) => {
                  const active = c.listingId === selListing && c.otherId === selWith
                  const mineLast = c.lastSenderId === userId
                  return (
                    <li key={conversationKey(c.listingId, c.otherId)}>
                      <button
                        type="button"
                        onClick={() => open(c)}
                        aria-current={active ? "true" : undefined}
                        className={`w-full text-left px-4 py-3 flex gap-3 items-start border-b border-border/60 transition-colors ${
                          active ? "bg-primary/10" : "hover:bg-muted/60"
                        }`}
                      >
                        <span className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center text-lg shrink-0 overflow-hidden">
                          {c.listingPhoto ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={c.listingPhoto} alt="" className="w-full h-full object-cover" />
                          ) : (
                            categoryEmoji("")
                          )}
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className="flex items-center justify-between gap-2">
                            <span className={`truncate text-sm ${c.unreadCount ? "font-bold" : "font-semibold"}`}>
                              {c.otherUsername ?? t("chat.otherUser")}
                            </span>
                            <span className="text-[11px] text-muted-foreground shrink-0">{fmtTime(c.lastAt)}</span>
                          </span>
                          <span className="block text-xs text-muted-foreground truncate">
                            {c.listingName ?? t("chat.listingGone")}
                          </span>
                          <span className="flex items-center justify-between gap-2 mt-0.5">
                            <span className={`text-xs truncate ${c.unreadCount ? "text-foreground" : "text-muted-foreground"}`}>
                              {c.lastContent ? `${mineLast ? `${t("chat.you")}: ` : ""}${c.lastContent}` : t("chat.empty")}
                            </span>
                            {c.unreadCount > 0 && (
                              <span
                                className="min-w-5 h-5 px-1.5 rounded-full bg-primary text-primary-foreground text-[11px] font-bold flex items-center justify-center shrink-0"
                                aria-label={t("chat.unread", { count: c.unreadCount })}
                              >
                                {c.unreadCount}
                              </span>
                            )}
                          </span>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* Seçili sohbet */}
        <section className={`flex flex-col min-h-0 ${threadOpen ? "flex" : "hidden md:flex"}`}>
          {threadOpen && selListing && selWith ? (
            // key: sohbet değişince bileşen sıfırdan kurulur; eski sohbetin
            // mesajları veya geç gelen istek cevapları yeni sohbete karışamaz.
            <ChatThread
              key={conversationKey(selListing, selWith)}
              listingId={selListing}
              otherId={selWith}
              meId={userId}
              header={
                <ThreadHeader conversation={selected} onBack={closeThread} />
              }
              onChanged={onThreadChanged}
            />
          ) : (
            <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground p-6 text-center">
              {t("chat.pickConversation")}
            </div>
          )}
        </section>
      </div>
    </Frame>
  )
}

function ThreadHeader({ conversation: c, onBack }: { conversation: Conversation | null; onBack: () => void }) {
  const { t } = useLocale()
  return (
    <div className="px-4 py-3 border-b border-border flex items-center gap-3">
      <Button variant="ghost" size="sm" className="md:hidden -ml-2" onClick={onBack}>
        ← {t("chat.back")}
      </Button>
      <div className="flex-1 min-w-0">
        <p className="font-semibold truncate">{c?.otherUsername ?? t("chat.otherUser")}</p>
        {c?.listingName ? (
          <Link href={`/ilan/${encodeURIComponent(c.listingId)}`} className="text-xs text-primary hover:underline truncate block">
            {c.listingName}
          </Link>
        ) : (
          <p className="text-xs text-muted-foreground">{c ? t("chat.listingGone") : ""}</p>
        )}
      </div>
      {c?.listingStatus && c.listingStatus !== "available" && c.listingStatus !== "reserved" && (
        <span className="hidden sm:inline text-[11px] text-muted-foreground max-w-40" title={t("chat.listingClosed")}>
          {t(`status.${c.listingStatus}`)}
        </span>
      )}
      {c?.reservationStatus && (
        <Link href="/rezervasyonlarim" className="shrink-0" title={t("chat.goReservation")}>
          <ReservationStatusBadge status={c.reservationStatus} />
        </Link>
      )}
    </div>
  )
}

function Frame({ children }: { children: React.ReactNode }) {
  const { t } = useLocale()
  return (
    <section className="pt-24 pb-8 lg:pt-28">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-2xl lg:text-3xl font-bold">{t("chat.title")}</h1>
        <p className="text-sm text-muted-foreground mb-4">{t("chat.subtitle")}</p>
        {children}
      </div>
    </section>
  )
}
