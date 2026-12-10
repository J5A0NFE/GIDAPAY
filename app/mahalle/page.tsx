import type { Metadata } from "next"
import { NeighborhoodView } from "@/components/food-share/neighborhood-view"

export const metadata: Metadata = { title: "Mahallem — GıdaPay" }

/** Mahalle bazlı ürün listesi ve yardım kuruluşları için toplu talep. */
export default function NeighborhoodPage() {
  return <NeighborhoodView />
}
