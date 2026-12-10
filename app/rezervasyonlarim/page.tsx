import type { Metadata } from "next"
import { ReservationsView } from "@/components/food-share/reservations-view"

export const metadata: Metadata = { title: "Rezervasyonlarım — GıdaPay" }

export default function ReservationsPage() {
  return <ReservationsView />
}
