import { ListingDetailView } from "@/components/food-share/listing-detail-view"

/** İlan detay sayfası: /ilan/<ilan-id>. Veri istemcide Supabase'ten çekilir. */
export default async function ListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <ListingDetailView id={decodeURIComponent(id)} />
}
