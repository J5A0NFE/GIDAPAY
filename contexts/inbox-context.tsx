"use client"

/**
 * Gelen kutusu: okunmamış mesaj sayısı + canlı yeni mesaj bildirimi.
 *
 * Tek bir Realtime aboneliği açılır (kullanıcıya gelen mesajlar). Açık olan
 * sohbet ekranı `useIncomingMessages` ile bu akışa abone olur; böylece her
 * ekranın kendi aboneliğini açması ve sohbet değişince karışması önlenir.
 * Realtime bağlantısı kurulamazsa (ör. ağ) sayı yine de pencereye dönüldüğünde
 * ve 60 saniyede bir yenilenir.
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react"
import { toast } from "sonner"
import { useAuthContext } from "@/contexts/auth-context"
import { useLocale } from "@/contexts/locale-context"
import { fetchUnreadCount, removeChannel, subscribeIncoming, type ChatMessage } from "@/lib/api/messages"

type Listener = (m: ChatMessage) => void

interface InboxContextValue {
  unreadCount: number
  refreshUnread: () => Promise<void>
  /** Açık sohbetin anahtarı; bu sohbete gelen mesaj için ayrıca bildirim gösterilmez. */
  setActiveConversation: (key: string | null) => void
  subscribe: (fn: Listener) => () => void
}

const InboxContext = createContext<InboxContextValue | null>(null)

export function InboxProvider({ children }: { children: ReactNode }) {
  const { user } = useAuthContext()
  const { t } = useLocale()
  const userId = user?.id ?? null
  const [unreadCount, setUnreadCount] = useState(0)
  const listeners = useRef(new Set<Listener>())
  const activeKey = useRef<string | null>(null)

  const refreshUnread = useCallback(async () => {
    if (!userId) {
      setUnreadCount(0)
      return
    }
    try {
      setUnreadCount(await fetchUnreadCount(userId))
    } catch (e) {
      console.error("fetchUnreadCount", e)
    }
  }, [userId])

  useEffect(() => {
    void refreshUnread()
    if (!userId) return
    const onFocus = () => void refreshUnread()
    window.addEventListener("focus", onFocus)
    const timer = window.setInterval(() => void refreshUnread(), 60000)
    const channel = subscribeIncoming(userId, (m) => {
      listeners.current.forEach((fn) => fn(m))
      const key = `${m.listingId}::${m.senderId}`
      if (key !== activeKey.current) {
        setUnreadCount((n) => n + 1)
        toast.message(t("chat.newMessageToast"), { description: m.content.slice(0, 80) })
      }
    })
    return () => {
      window.removeEventListener("focus", onFocus)
      window.clearInterval(timer)
      removeChannel(channel)
    }
  }, [userId, refreshUnread, t])

  const subscribe = useCallback((fn: Listener) => {
    listeners.current.add(fn)
    return () => {
      listeners.current.delete(fn)
    }
  }, [])

  const setActiveConversation = useCallback((key: string | null) => {
    activeKey.current = key
  }, [])

  return (
    <InboxContext.Provider value={{ unreadCount, refreshUnread, setActiveConversation, subscribe }}>
      {children}
    </InboxContext.Provider>
  )
}

export function useInbox() {
  const ctx = useContext(InboxContext)
  if (!ctx) throw new Error("useInbox must be used within InboxProvider")
  return ctx
}

/** Gelen her yeni mesajda çağrılır (ekran açıkken). */
export function useIncomingMessages(fn: Listener) {
  const { subscribe } = useInbox()
  const ref = useRef(fn)
  useEffect(() => {
    ref.current = fn
  }, [fn])
  useEffect(() => subscribe((m) => ref.current(m)), [subscribe])
}
