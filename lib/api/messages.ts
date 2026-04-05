import type { RealtimeChannel } from "@supabase/supabase-js"
import { supabase } from "@/lib/supabase"
import type { MessageWithProfile as AppMessage } from "@/lib/types/food-share"

export async function fetchConversation(
  listingId: string,
  me: string,
  ownerId: string
): Promise<AppMessage[]> {
  const { data } = await supabase
    .from("messages")
    .select("id, content, created_at, sender_id, receiver_id, profiles(username)")
    .eq("listing_id", listingId)
    .or(
      `and(sender_id.eq.${me},receiver_id.eq.${ownerId}),and(sender_id.eq.${ownerId},receiver_id.eq.${me})`
    )
    .order("created_at", { ascending: true })
    .limit(50)

  return (data ?? []) as AppMessage[]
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
  onInsert: (row: Record<string, unknown>) => void
): RealtimeChannel {
  return supabase
    .channel(`dm:${listingId}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter: `listing_id=eq.${listingId}`,
      },
      (payload) => onInsert(payload.new as Record<string, unknown>)
    )
    .subscribe()
}

export function removeChannel(ch: RealtimeChannel) {
  supabase.removeChannel(ch)
}
