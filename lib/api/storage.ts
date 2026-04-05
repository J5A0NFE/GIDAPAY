import { supabase } from "@/lib/supabase"

const BUCKET = "listing-photos"

export async function uploadListingPhoto(listingId: string, dataUrl: string) {
  try {
    const res = await fetch(dataUrl)
    const blob = await res.blob()
    const ext = blob.type.split("/")[1] || "jpg"
    const path = `${listingId}.${ext}`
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
  const path = publicUrl.split("/").pop()
  if (!path) return
  await supabase.storage.from(BUCKET).remove([path])
}
