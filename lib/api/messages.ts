/**
 * Mesajlaşma işlemleri.
 *
 * Bir "sohbet" = bir ilan + iki kullanıcı. Yetki (kimin kime yazabileceği)
 * veritabanındaki can_message fonksiyonu ve RLS ile denetlenir; gönderen adı ve
 * zaman sunucuda atanır.
 */
import type { RealtimeChannel } from "@supabase/supabase-js"
import { supabase } from "@/lib/supabase"
import type { ListingStatus, ReservationStatus } from "@/lib/types/food-share"

export interface ChatMessage {
  id: string
  listingId: string
  senderId: string
  receiverId: string
  content: string
  createdAt: string
  readAt: string | null
}

interface MessageRow {
  id: string
  listing_id: string
  sender_id: string
  receiver_id: string
  content: string
  created_at: string
  read_at: string | null
}

const MESSAGE_SELECT = "id, listing_id, sender_id, receiver_id, content, created_at, read_at"

export function mapMessageRow(r: MessageRow): ChatMessage {
  return {
    id: r.id,
    listingId: r.listing_id,
    senderId: r.sender_id,
    receiverId: r.receiver_id,
    content: r.content,
    createdAt: r.created_at,
    readAt: r.read_at,
  }
}

/** Sohbeti benzersiz tanımlayan anahtar (yarış durumlarını ayırt etmek için). */
export function conversationKey(listingId: string, otherId: string) {
  return `${listingId}::${otherId}`
}

export interface Conversation {
  listingId: string
  otherId: string
  otherUsername: string | null
  listingName: string | null
  listingPhoto: string | null
  listingStatus: ListingStatus | null
  listingOwnerId: string | null
  lastContent: string
  lastSenderId: string
  lastAt: string
  unreadCount: number
  reservationId: string | null
  reservationStatus: ReservationStatus | null
}

interface ConversationRow {
  listing_id: string
  other_id: string
  other_username: string | null
  listing_name: string | null
  listing_photo: string | null
  listing_status: ListingStatus | null
  listing_owner_id: string | null
  last_content: string
  last_sender_id: string
  last_at: string
  unread_count: number
  reservation_id: string | null
  reservation_status: ReservationStatus | null
}

/** Kullanıcının tüm sohbetleri, en yeni mesaja göre sıralı (my_conversations RPC). */
export async function fetchConversations(): Promise<Conversation[]> {
  const { data, error } = await supabase.rpc("my_conversations")
  if (error) throw new Error(error.message)
  return ((data ?? []) as ConversationRow[]).map((r) => ({
    listingId: r.listing_id,
    otherId: r.other_id,
    otherUsername: r.other_username,
    listingName: r.listing_name,
    listingPhoto: r.listing_photo,
    listingStatus: r.listing_status,
    listingOwnerId: r.listing_owner_id,
    lastContent: r.last_content,
    lastSenderId: r.last_sender_id,
    lastAt: r.last_at,
    unreadCount: Number(r.unread_count ?? 0),
    reservationId: r.reservation_id,
    reservationStatus: r.reservation_status,
  }))
}

export const THREAD_PAGE_SIZE = 50

/**
 * Bir sohbetin mesajları. En yeni `THREAD_PAGE_SIZE` mesaj gelir (eski
 * sürüm en ESKİ 100 mesajı getirdiği için yeni mesajlar görünmüyordu).
 * Daha eskiler `before` ile sayfa sayfa yüklenir. Sonuç eskiden yeniye sıralıdır.
 */
export async function fetchThread(
  listingId: string,
  me: string,
  other: string,
  before?: string
): Promise<{ messages: ChatMessage[]; hasOlder: boolean }> {
  let q = supabase
    .from("messages")
    .select(MESSAGE_SELECT)
    .eq("listing_id", listingId)
    .or(`and(sender_id.eq.${me},receiver_id.eq.${other}),and(sender_id.eq.${other},receiver_id.eq.${me})`)
    .order("created_at", { ascending: false })
    .limit(THREAD_PAGE_SIZE + 1)
  if (before) q = q.lt("created_at", before)
  const { data, error } = await q
  if (error) throw new Error(error.message)
  const rows = (data ?? []) as MessageRow[]
  return {
    messages: rows.slice(0, THREAD_PAGE_SIZE).reverse().map(mapMessageRow),
    hasOlder: rows.length > THREAD_PAGE_SIZE,
  }
}

/** Mesaj gönderir ve kaydedilen satırı döndürür (ekranda geçici mesajın yerine konur). */
export async function sendMessage(row: {
  listingId: string
  senderId: string
  receiverId: string
  content: string
}): Promise<ChatMessage> {
  const { data, error } = await supabase
    .from("messages")
    .insert({
      listing_id: row.listingId,
      sender_id: row.senderId,
      receiver_id: row.receiverId,
      content: row.content,
    })
    .select(MESSAGE_SELECT)
    .single()
  if (error) throw new Error(error.message)
  return mapMessageRow(data as MessageRow)
}

/** Sohbetteki bana gelen mesajları okundu yapar. */
export async function markConversationRead(listingId: string, otherId: string) {
  const { error } = await supabase.rpc("mark_conversation_read", { p_listing_id: listingId, p_other: otherId })
  if (error) throw new Error(error.message)
}

/** Okunmamış mesaj sayısı (menüdeki rozet için). */
export async function fetchUnreadCount(userId: string): Promise<number> {
  const { count, error } = await supabase
    .from("messages")
    .select("id", { count: "exact", head: true })
    .eq("receiver_id", userId)
    .is("read_at", null)
  if (error) throw new Error(error.message)
  return count ?? 0
}

/**
 * Kullanıcıya gelen yeni mesajları canlı dinler (Supabase Realtime).
 * RLS gereği kullanıcı yalnızca kendisine gelen satırları alır.
 */
export function subscribeIncoming(userId: string, onInsert: (m: ChatMessage) => void): RealtimeChannel {
  return supabase
    .channel(`inbox:${userId}`)
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "messages", filter: `receiver_id=eq.${userId}` },
      (payload) => onInsert(mapMessageRow(payload.new as MessageRow))
    )
    .subscribe()
}

export function removeChannel(ch: RealtimeChannel) {
  void supabase.removeChannel(ch)
}
