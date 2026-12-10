import { supabase } from "@/lib/supabase"

const BUCKET = "listing-photos"

/**
 * Fotoğrafı "<kullanıcı-id>/<ilan-id>.<uzantı>" yoluna yükler. Storage
 * politikası yalnızca kendi klasörüne yazmaya izin verir.
 * Hata olursa null döner; ilan fotoğrafsız kaydedilir ve çağıran taraf
 * kullanıcıyı uyarır.
 */
export async function uploadListingPhoto(userId: string, listingId: string, dataUrl: string) {
  try {
    const res = await fetch(dataUrl)
    const blob = await res.blob()
    const ext = blob.type.split("/")[1] || "jpg"
    const path = `${userId}/${listingId}.${ext}`
    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(path, blob, { contentType: blob.type, upsert: true })
    if (error) {
      console.warn("uploadListingPhoto", error)
      return null
    }
    const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
    return data.publicUrl
  } catch (e) {
    console.warn("uploadListingPhoto error", e)
    return null
  }
}

export async function removeListingPhotoByPublicUrl(publicUrl: string | null) {
  if (!publicUrl) return
  // Public URL: .../object/public/listing-photos/<yol>. Bucket adından sonrasını al
  // (eski klasörsüz dosyalar ve yeni "<uid>/<dosya>" yolları için çalışır).
  const marker = `/${BUCKET}/`
  const idx = publicUrl.indexOf(marker)
  if (idx === -1) return
  const path = decodeURIComponent(publicUrl.slice(idx + marker.length))
  const { error } = await supabase.storage.from(BUCKET).remove([path])
  if (error) console.warn("removeListingPhoto", error.message)
}
