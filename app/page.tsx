"use client"

import { Hero } from "@/components/food-share/hero"
import { HowItWorks } from "@/components/food-share/how-it-works"
import { FeaturesSection } from "@/components/food-share/features-section"
import { UserPanel } from "@/components/food-share/user-panel"
import { DashboardStats } from "@/components/food-share/dashboard-stats"
import { CityLeaderboard } from "@/components/food-share/city-leaderboard"
import { FoodListings } from "@/components/food-share/food-listings"
import { MapSection } from "@/components/food-share/map-section"
import { ShareForm } from "@/components/food-share/share-form"
import { useOpenAuth } from "@/components/food-share/app-shell"

/**
 * Ana sayfa. Keşfet (#listings), Harita (#map) ve İlan oluştur (#add)
 * bölümleri aynı sayfadadır; liste ve harita aynı filtrelenmiş veriyi gösterir.
 * Ortak menü ve sağlayıcılar app/layout.tsx → AppShell içindedir.
 */
export default function HomePage() {
  const openAuth = useOpenAuth()
  return (
    <>
      <Hero />
      <HowItWorks />
      <FeaturesSection />
      <UserPanel onOpenAuth={openAuth} />
      <DashboardStats />
      <CityLeaderboard />
      <FoodListings />
      <MapSection />
      <ShareForm />
    </>
  )
}
