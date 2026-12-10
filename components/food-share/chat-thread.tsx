"use client"

/**
 * Tek bir sohbetin mesajları ve mesaj yazma alanı.
 *
 * - En yeni 50 mesaj yüklenir; "Daha eski mesajlar" ile geriye doğru sayfalanır.
 * - Gönderilen mesaj hemen ekranda görünür ("gönderiliyor"); sunucu cevabı
 *   gelince gerçek kayıtla değiştirilir. Başarısız olursa mesaj kaybolmaz:
 *   "Tekrar dene" / "Sil" seçenekleriyle kalır.
 * - Gelen mesajlar Realtime ile eklenir; aynı mesaj iki kez eklenmez (id kontrolü).
 * - Sohbet açıldığında ve yeni mesaj geldiğinde okundu olarak işaretlenir.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { AlertCircle, Check, CheckCheck, Loader2, Send } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useIncomingMessages, useInbox } from "@/contexts/inbox-context"
import { useLocale } from "@/contexts/locale-context"
import { useErrorMessage } from "@/hooks/use-error-message"
import {
  conversationKey,
  fetchThread,
  markConversationRead,
  sendMessage,
  type ChatMessage,
} from "@/lib/api/messages"

const MAX_LEN = 2000

/** Ekrandaki mesaj: gerçek kayıt ya da henüz gönderilmekte / başarısız olan geçici mesaj. */
type UiMessage = ChatMessage & { local?: "sending" | "failed" }

export function ChatThread({
  listingId,
  otherId,
  meId,
  header,
  onChanged,
}: {
  listingId: string
  otherId: string
  meId: string
  header: ReactNode
  /** Mesaj gönderildi / okundu bilgisi değişti (liste ve rozet tazelenir). */
  onChanged: () => void
}) {
  const { t, dateLocale } = useLocale()
  const toMessage = useErrorMessage()
  const { setActiveConversation } = useInbox()
  const [messages, setMessages] = useState<UiMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [hasOlder, setHasOlder] = useState(false)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [text, setText] = useState("")
  const listRef = useRef<HTMLDivElement>(null)
  const stickToBottom = useRef(true)

  const key = conversationKey(listingId, otherId)

  const markRead = useCallback(async () => {
    try {
      await markConversationRead(listingId, otherId)
      onChanged()
    } catch (e) {
      console.error("markConversationRead", e)
    }
  }, [listingId, otherId, onChanged])

  // İlk yükleme. Bileşen sohbet anahtarıyla kurulduğu için bu yalnızca bir kez çalışır.
  useEffect(() => {
    let cancelled = false
    setActiveConversation(key)
    ;(async () => {
      try {
        const res = await fetchThread(listingId, meId, otherId)
        if (cancelled) return
        setMessages(res.messages)
        setHasOlder(res.hasOlder)
        if (res.messages.some((m) => m.receiverId === meId && !m.readAt)) void markRead()
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e))
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
      setActiveConversation(null)
    }
  }, [key, listingId, meId, otherId, markRead, setActiveConversation])

  // Canlı gelen mesaj bu sohbete aitse ekle ve okundu yap.
  useIncomingMessages((m) => {
    if (m.listingId !== listingId || m.senderId !== otherId) return
    setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]))
    void markRead()
  })

  // Yeni mesaj eklenince (kullanıcı yukarı kaydırmadıysa) en alta in.
  useEffect(() => {
    const el = listRef.current
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight
  }, [messages])

  const loadOlder = async () => {
    const oldest = messages.find((m) => !m.local)
    if (!oldest) return
    setLoadingOlder(true)
    const el = listRef.current
    const prevHeight = el?.scrollHeight ?? 0
    try {
      const res = await fetchThread(listingId, meId, otherId, oldest.createdAt)
      stickToBottom.current = false
      setMessages((prev) => [...res.messages.filter((m) => !prev.some((p) => p.id === m.id)), ...prev])
      setHasOlder(res.hasOlder)
      // Kaydırma konumunu koru (eski mesajlar üstte eklenince ekran zıplamasın).
      requestAnimationFrame(() => {
        if (el) el.scrollTop = el.scrollHeight - prevHeight
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoadingOlder(false)
    }
  }

  const deliver = async (tempId: string, content: string) => {
    try {
      const saved = await sendMessage({ listingId, senderId: meId, receiverId: otherId, content })
      setMessages((prev) => prev.map((m) => (m.id === tempId ? saved : m)))
      onChanged()
    } catch (e) {
      setMessages((prev) => prev.map((m) => (m.id === tempId ? { ...m, local: "failed" } : m)))
      const msg = e instanceof Error ? e.message : ""
      setError(msg.includes("row-level security") ? t("chat.notAllowed") : toMessage(e))
    }
  }

  const send = () => {
    const content = text.trim()
    if (!content || content.length > MAX_LEN) return
    setError(null)
    const tempId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    stickToBottom.current = true
    setMessages((prev) => [
      ...prev,
      {
        id: tempId,
        listingId,
        senderId: meId,
        receiverId: otherId,
        content,
        createdAt: new Date().toISOString(),
        readAt: null,
        local: "sending",
      },
    ])
    setText("")
    void deliver(tempId, content)
  }

  const retry = (m: UiMessage) => {
    setError(null)
    setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, local: "sending" } : x)))
    void deliver(m.id, m.content)
  }

  const dayLabel = (iso: string) => {
    const d = new Date(iso)
    const today = new Date()
    const yesterday = new Date(today)
    yesterday.setDate(today.getDate() - 1)
    if (d.toDateString() === today.toDateString()) return t("chat.today")
    if (d.toDateString() === yesterday.toDateString()) return t("chat.yesterday")
    return d.toLocaleDateString(dateLocale, { day: "numeric", month: "long", year: "numeric" })
  }

  return (
    <>
      {header}
      <div
        ref={listRef}
        className="flex-1 overflow-y-auto px-3 sm:px-5 py-4 space-y-1.5 bg-muted/20"
        onScroll={(e) => {
          const el = e.currentTarget
          stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
        }}
        aria-live="polite"
      >
        {loading ? (
          <div className="flex justify-center py-10" aria-busy="true">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
            {hasOlder && (
              <div className="flex justify-center pb-2">
                <Button size="sm" variant="outline" onClick={() => void loadOlder()} disabled={loadingOlder}>
                  {loadingOlder ? t("common.loading") : t("chat.loadOlder")}
                </Button>
              </div>
            )}
            {messages.length === 0 && !error && (
              <p className="text-sm text-center text-muted-foreground py-10">{t("chat.empty")}</p>
            )}
            {messages.map((m, i) => {
              const mine = m.senderId === meId
              const newDay = i === 0 || new Date(messages[i - 1].createdAt).toDateString() !== new Date(m.createdAt).toDateString()
              return (
                <div key={m.id}>
                  {newDay && (
                    <p className="text-center text-[11px] text-muted-foreground my-3">
                      <span className="px-2 py-0.5 rounded-full bg-background border border-border">{dayLabel(m.createdAt)}</span>
                    </p>
                  )}
                  <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[85%] sm:max-w-[70%] rounded-2xl px-3 py-2 text-sm shadow-sm ${
                        mine
                          ? `bg-primary text-primary-foreground rounded-br-md ${m.local === "failed" ? "opacity-60" : ""}`
                          : "bg-background border border-border rounded-bl-md"
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">{m.content}</p>
                      <p className={`text-[10px] mt-1 flex items-center gap-1 justify-end ${mine ? "opacity-80" : "text-muted-foreground"}`}>
                        {new Date(m.createdAt).toLocaleTimeString(dateLocale, { hour: "2-digit", minute: "2-digit" })}
                        {mine && m.local === "sending" && <Loader2 className="w-3 h-3 animate-spin" aria-label={t("chat.sending")} />}
                        {mine && !m.local && (m.readAt ? <CheckCheck className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />)}
                      </p>
                    </div>
                  </div>
                  {mine && m.local === "failed" && (
                    <div className="flex justify-end gap-2 text-xs mt-0.5">
                      <span className="text-destructive">{t("chat.sendFailed")}</span>
                      <button type="button" className="text-primary font-medium" onClick={() => retry(m)}>
                        {t("chat.retry")}
                      </button>
                      <button
                        type="button"
                        className="text-muted-foreground"
                        onClick={() => setMessages((prev) => prev.filter((x) => x.id !== m.id))}
                      >
                        {t("chat.discard")}
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </>
        )}
      </div>

      {error && (
        <p className="px-4 py-2 text-xs text-destructive border-t border-border flex items-start gap-1.5" role="alert">
          <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          {error}
        </p>
      )}

      <form
        className="border-t border-border p-3 flex gap-2 items-end bg-background"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        <div className="flex-1">
          <label htmlFor="chat-input" className="sr-only">{t("chat.placeholder")}</label>
          <textarea
            id="chat-input"
            rows={1}
            value={text}
            maxLength={MAX_LEN}
            onChange={(e) => {
              setText(e.target.value)
              // Yazdıkça büyüyen alan (en fazla ~5 satır).
              e.target.style.height = "auto"
              e.target.style.height = `${Math.min(e.target.scrollHeight, 128)}px`
            }}
            onKeyDown={(e) => {
              // Türkçe/Asya klavyelerinde harf birleştirme sırasında Enter göndermesin.
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                send()
              }
            }}
            placeholder={t("chat.placeholder")}
            disabled={loading}
            className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 max-h-32"
          />
          <p className="text-[10px] text-muted-foreground mt-1 hidden sm:flex justify-between">
            <span>{t("chat.enterHint")}</span>
            {text.length > MAX_LEN * 0.8 && <span>{t("chat.chars", { n: text.length })}</span>}
          </p>
        </div>
        <Button type="submit" size="icon" className="rounded-xl h-11 w-11 shrink-0" disabled={!text.trim() || loading} aria-label={t("chat.send")}>
          <Send className="w-4 h-4" />
        </Button>
      </form>
    </>
  )
}
