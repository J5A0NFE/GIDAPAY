import type { RealtimeChannel } from "@supabase/supabase-js"
import { supabase } from "@/lib/supabase"
import type { MessageWithProfile } from "@/lib/types/food-share"

const MESSAGE_SELECT =
  "id, content, created_at, sender_id, receiver_id, sender_username"

/** İki kullanıcı arasındaki ilan sohbeti (sıra fark etmez). */
export async function fetchConversation(
  listingId: string,
  userA: string,
  userB: string
): Promise<MessageWithProfile[]> {
  const { data, error } = await supabase
    .from("messages")
    .select(MESSAGE_SELECT)
    .eq("listing_id", listingId)
    .or(
      `and(sender_id.eq.${userA},receiver_id.eq.${userB}),and(sender_id.eq.${userB},receiver_id.eq.${userA})`
    )
    .order("created_at", { ascending: true })
    .limit(100)

  if (error) {
    console.error("fetchConversation error:", error.message || error)
    const { data: fallback, error: fallbackError } = await supabase
      .from("messages")
      .select("id, content, created_at, sender_id, receiver_id, sender_username")
      .eq("listing_id", listingId)
      .or(
        `and(sender_id.eq.${userA},receiver_id.eq.${userB}),and(sender_id.eq.${userB},receiver_id.eq.${userA})`
      )
      .order("created_at", { ascending: true })
      .limit(100)
    if (fallbackError) {
      console.error("fetchConversation fallback error:", fallbackError.message || fallbackError)
      return []
    }
    return (fallback ?? []).map((m) => ({
      ...m,
      profiles: null,
    })) as MessageWithProfile[]
  }

  return (data ?? []).map((m) => ({
    ...m,
    profiles: null,
  })) as MessageWithProfile[]
}

export interface ConversationCounterpart {
  userId: string
  username: string | null
  lastAt: string
}

/** Satıcı: bu ilanda mesajlaştığı alıcılar (son mesaja göre sıralı). */
export async function listCounterpartsForOwner(
  listingId: string,
  ownerId: string
): Promise<ConversationCounterpart[]> {
  const { data, error } = await supabase
    .from("messages")
    .select("sender_id, receiver_id, created_at, sender_username, profiles(username)")
    .eq("listing_id", listingId)
    .or(`sender_id.eq.${ownerId},receiver_id.eq.${ownerId}`)
    .order("created_at", { ascending: false })
    .limit(200)

    if (error) {
      console.log("FULL ERROR:")
      console.log(JSON.stringify(error, null, 2))
      return []
    }

  const map = new Map<string, ConversationCounterpart>()
  for (const row of data ?? []) {
    const r = row as {
      sender_id: string
      receiver_id: string
      created_at: string
      sender_username: string | null
      profiles: { username: string | null } | null
    }
    const otherId = r.sender_id === ownerId ? r.receiver_id : r.sender_id
    if (!otherId || otherId === ownerId) continue
    if (map.has(otherId)) continue
    const name =
      r.sender_id === otherId
        ? r.profiles?.username ?? r.sender_username
        : null
    map.set(otherId, {
      userId: otherId,
      username: name,
      lastAt: r.created_at,
    })
  }

  const ids = [...map.keys()]
  if (ids.length > 0) {
    const { data: profs } = await supabase
      .from("profiles")
      .select("id, username")
      .in("id", ids)
    for (const p of profs ?? []) {
      const cur = map.get(p.id)
      if (cur && !cur.username) cur.username = p.username
    }
  }

  return [...map.values()].sort(
    (a, b) => new Date(b.lastAt).getTime() - new Date(a.lastAt).getTime()
  )
}

export async function sendMessage(row: {
  listingId: string
  senderId: string
  receiverId: string
  senderUsername: string | null
  content: string
}) {
  return supabase.from("messages").insert({
    listing_id: row.listingId,
    sender_id: row.senderId,
    receiver_id: row.receiverId,
    sender_username: row.senderUsername,
    content: row.content,
  })
}

export function subscribeListingMessages(
  listingId: string,
  userA: string,
  userB: string,
  onInsert: (row: Record<string, unknown>) => void
): RealtimeChannel {
  return supabase
    .channel(`dm:${listingId}:${userA}:${userB}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter: `listing_id=eq.${listingId}`,
      },
      (payload) => {
        const m = payload.new as {
          sender_id: string
          receiver_id: string
        }
        const ok =
          (m.sender_id === userA && m.receiver_id === userB) ||
          (m.sender_id === userB && m.receiver_id === userA)
        if (ok) onInsert(payload.new as Record<string, unknown>)
      }
    )
    .subscribe()
}

export function removeChannel(ch: RealtimeChannel) {
  supabase.removeChannel(ch)
}
