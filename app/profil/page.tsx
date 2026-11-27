import type { Metadata } from "next"
import { ProfileView } from "@/components/food-share/profile-view"

export const metadata: Metadata = { title: "Profilim — GıdaPay" }

export default function ProfilePage() {
  return <ProfileView />
}
