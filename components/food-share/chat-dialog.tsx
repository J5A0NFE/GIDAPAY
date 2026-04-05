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
  removeChannel,
  sendMessage,
  subscribeListingMessages,
} from "@/lib/api/messages"
import { fetchProfile } from "@/lib/api/profiles"
import type { MessageWithProfile } from "@/lib/types/food-share"
import type { RealtimeChannel } from "@supabase/supabase-js"

interface ChatDialogProps {
  open: boolean
  onOpenChange: (v: boolean) => void
  listingId: string | null
  listingName: string
  ownerId: string | null
  currentUserId: string | null
  senderUsername: string | null
}

export function ChatDialog({
  open,
  onOpenChange,
  listingId,
  listingName,
  ownerId,
  currentUserId,
  senderUsername,
}: ChatDialogProps) {
  const [messages, setMessages] = useState<MessageWithProfile[]>([])
  const [input, setInput] = useState("")
  const [ownerName, setOwnerName] = useState("")
  const channelRef = useRef<RealtimeChannel | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open || !listingId || !ownerId || !currentUserId) return

    let cancelled = false
    ;(async () => {
      const prof = await fetchProfile(ownerId)
      if (!cancelled) setOwnerName(prof?.username ?? "Owner")
      const rows = await fetchConversation(listingId, currentUserId, ownerId)
      if (!cancelled) setMessages(rows)
    })()

    if (channelRef.current) {
      removeChannel(channelRef.current)
      channelRef.current = null
    }
    const ch = subscribeListingMessages(listingId, (payload) => {
      const m = payload as unknown as {
        sender_id: string
        receiver_id: string
        listing_id: string
      }
      if (!currentUserId || !ownerId) return
      const me = currentUserId
      const owner = ownerId
      const ok =
        (m.sender_id === me || m.sender_id === owner) &&
        (m.receiver_id === me || m.receiver_id === owner)
      if (!ok) return
      fetchConversation(listingId!, me, owner).then(setMessages)
    })
    channelRef.current = ch

    return () => {
      cancelled = true
      if (channelRef.current) {
        removeChannel(channelRef.current)
        channelRef.current = null
      }
    }
  }, [open, listingId, ownerId, currentUserId])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  const send = async () => {
    const text = input.trim()
    if (!text || !listingId || !ownerId || !currentUserId) return
    setInput("")
    const { error } = await sendMessage({
      listingId,
      senderId: currentUserId,
      receiverId: ownerId,
      senderUsername,
      content: text,
    })
    if (error) {
      setInput(text)
      alert(error.message)
      return
    }
    const rows = await fetchConversation(listingId, currentUserId, ownerId)
    setMessages(rows)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Chat — {listingName}</DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground">with {ownerName}</p>
        <div className="flex-1 min-h-[200px] max-h-[320px] overflow-y-auto space-y-2 py-2">
          {messages.length === 0 && (
            <p className="text-sm text-center text-muted-foreground py-8">No messages yet.</p>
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
                      {m.profiles?.username ?? "User"}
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
            placeholder="Message…"
            onKeyDown={(e) => {
              if (e.key === "Enter") void send()
            }}
          />
          <Button type="button" onClick={() => void send()}>
            Send
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
