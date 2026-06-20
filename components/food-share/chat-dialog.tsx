"use client"

import { useEffect, useRef, useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  fetchConversation,
  listCounterpartsForOwner,
  removeChannel,
  sendMessage,
  subscribeListingMessages,
  type ConversationCounterpart,
} from "@/lib/api/messages"
import { fetchProfile } from "@/lib/api/profiles"
import { useLocale } from "@/contexts/locale-context"
import type { MessageWithProfile } from "@/lib/types/food-share"
import type { RealtimeChannel } from "@supabase/supabase-js"
import { toast } from "sonner"

interface ChatDialogProps {
  open: boolean
  onOpenChange: (v: boolean) => void
  listingId: string | null
  listingName: string
  ownerId: string | null
  currentUserId: string | null
  senderUsername: string | null
  /** Karşı taraf (alıcı için satıcı id; satıcı için alıcı id). */
  initialCounterpartId: string | null
  /** Satıcı mı? */
  isOwner: boolean
  /** Rezerve eden kullanıcı (varsa öncelikli sohbet). */
  reservedById?: string | null
}

export function ChatDialog({
  open,
  onOpenChange,
  listingId,
  listingName,
  ownerId,
  currentUserId,
  senderUsername,
  initialCounterpartId,
  isOwner,
  reservedById,
}: ChatDialogProps) {
  const { t } = useLocale()
  const [messages, setMessages] = useState<MessageWithProfile[]>([])
  const [input, setInput] = useState("")
  const [counterpartId, setCounterpartId] = useState<string | null>(null)
  const [counterpartName, setCounterpartName] = useState("")
  const [counterparts, setCounterparts] = useState<ConversationCounterpart[]>([])
  const channelRef = useRef<RealtimeChannel | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    setCounterpartId(initialCounterpartId)
  }, [open, initialCounterpartId])

  useEffect(() => {
    if (!open || !listingId || !ownerId || !currentUserId) return

    let cancelled = false

    const loadThread = async (otherId: string) => {
      const prof = await fetchProfile(otherId)
      if (!cancelled) setCounterpartName(prof?.username ?? t("chat.otherUser"))
      const rows = await fetchConversation(listingId, currentUserId, otherId)
      if (!cancelled) setMessages(rows)
    }

    ;(async () => {
      if (isOwner) {
        const list = await listCounterpartsForOwner(listingId, ownerId)
        if (cancelled) return
        setCounterparts(list)
        let pick = initialCounterpartId
        if (!pick && reservedById && reservedById !== ownerId) pick = reservedById
        if (!pick && list.length > 0) pick = list[0].userId
        if (pick) {
          setCounterpartId(pick)
          await loadThread(pick)
        } else {
          setMessages([])
          setCounterpartName("")
        }
      } else if (initialCounterpartId) {
        setCounterpartId(initialCounterpartId)
        await loadThread(initialCounterpartId)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [
    open,
    listingId,
    ownerId,
    currentUserId,
    isOwner,
    initialCounterpartId,
    reservedById,
    t,
  ])

  useEffect(() => {
    if (!open || !listingId || !currentUserId || !counterpartId) return

    if (channelRef.current) {
      removeChannel(channelRef.current)
      channelRef.current = null
    }

    const refresh = () => {
      fetchConversation(listingId, currentUserId, counterpartId).then(setMessages)
    }

    const ch = subscribeListingMessages(
      listingId,
      currentUserId,
      counterpartId,
      () => refresh()
    )
    channelRef.current = ch

    const poll = window.setInterval(refresh, 4000)

    return () => {
      window.clearInterval(poll)
      if (channelRef.current) {
        removeChannel(channelRef.current)
        channelRef.current = null
      }
    }
  }, [open, listingId, currentUserId, counterpartId])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  const send = async () => {
    const text = input.trim()
    if (!text || !listingId || !currentUserId || !counterpartId) {
      if (!counterpartId) toast.message(t("chat.pickCounterpart"))
      return
    }
    setInput("")
    const { error } = await sendMessage({
      listingId,
      senderId: currentUserId,
      receiverId: counterpartId,
      senderUsername,
      content: text,
    })
    if (error) {
      setInput(text)
      toast.error(error.message || t("chat.sendFailed"))
      return
    }
    const rows = await fetchConversation(listingId, currentUserId, counterpartId)
    setMessages(rows)
  }

  const onPickCounterpart = async (id: string) => {
    if (!listingId || !currentUserId) return
    setCounterpartId(id)
    const prof = await fetchProfile(id)
    setCounterpartName(prof?.username ?? t("chat.otherUser"))
    const rows = await fetchConversation(listingId, currentUserId, id)
    setMessages(rows)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>{t("chat.title", { name: listingName })}</DialogTitle>
        </DialogHeader>

        {isOwner && counterparts.length > 1 && (
          <div className="flex flex-wrap gap-2 pb-2">
            {counterparts.map((c) => (
              <Button
                key={c.userId}
                type="button"
                size="sm"
                variant={counterpartId === c.userId ? "default" : "outline"}
                onClick={() => void onPickCounterpart(c.userId)}
              >
                {c.username ?? c.userId.slice(0, 6)}
              </Button>
            ))}
          </div>
        )}

        {counterpartName ? (
          <p className="text-xs text-muted-foreground">
            {t("chat.with", { name: counterpartName })}
          </p>
        ) : isOwner ? (
          <p className="text-xs text-muted-foreground">{t("chat.noCounterpartYet")}</p>
        ) : null}

        <div className="flex-1 min-h-[200px] max-h-[320px] overflow-y-auto space-y-2 py-2">
          {messages.length === 0 && (
            <p className="text-sm text-center text-muted-foreground py-8">
              {t("chat.empty")}
            </p>
          )}
          {messages.map((m) => {
            const mine = m.sender_id === currentUserId
            return (
              <div
                key={m.id}
                className={`flex ${mine ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
                    mine
                      ? "bg-primary text-primary-foreground rounded-br-sm"
                      : "bg-muted border border-border rounded-bl-sm"
                  }`}
                >
                  {!mine && (
                    <p className="text-[10px] opacity-80 mb-0.5">
                      {m.profiles?.username ?? m.sender_username ?? "User"}
                    </p>
                  )}
                  {m.content}
                  <p className="text-[10px] opacity-70 mt-1">
                    {new Date(m.created_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              </div>
            )
          })}
          <div ref={bottomRef} />
        </div>
        <div className="flex gap-2 pt-2 border-t border-border">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t("chat.placeholder")}
            disabled={!counterpartId}
            onKeyDown={(e) => {
              if (e.key === "Enter") void send()
            }}
          />
          <Button type="button" onClick={() => void send()} disabled={!counterpartId}>
            {t("chat.send")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
