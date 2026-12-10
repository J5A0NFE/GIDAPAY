import type { Metadata } from "next"
import { Suspense } from "react"
import { MessagesView } from "@/components/food-share/messages-view"

export const metadata: Metadata = { title: "Mesajlar — GıdaPay" }

/** Mesajlar sayfası. Seçili sohbet adres çubuğundaki ?listing=&with= ile belirlenir. */
export default function MessagesPage() {
  return (
    <Suspense>
      <MessagesView />
    </Suspense>
  )
}
