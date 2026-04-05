"use client"

import { useState } from "react"
import { Header } from "@/components/food-share/header"
import { Hero } from "@/components/food-share/hero"
import { UserPanel } from "@/components/food-share/user-panel"
import { DashboardStats } from "@/components/food-share/dashboard-stats"
import { CityLeaderboard } from "@/components/food-share/city-leaderboard"
import { MapSection } from "@/components/food-share/map-section"
import { FoodListings } from "@/components/food-share/food-listings"
import { ShareForm } from "@/components/food-share/share-form"
import { Footer } from "@/components/food-share/footer"
import { AuthProvider } from "@/contexts/auth-context"
import { FoodShareProvider } from "@/contexts/food-share-context"
import { AuthDialog } from "@/components/food-share/auth-dialog"

function FoodShareShell() {
  const [authOpen, setAuthOpen] = useState(false)

  return (
    <>
      <Header onOpenAuth={() => setAuthOpen(true)} />
      <main className="min-h-screen">
        <Hero />
        <UserPanel onOpenAuth={() => setAuthOpen(true)} />
        <DashboardStats />
        <CityLeaderboard />
        <MapSection />
        <FoodListings />
        <ShareForm />
      </main>
      <Footer />
      <AuthDialog open={authOpen} onOpenChange={setAuthOpen} />
    </>
  )
}

export default function FoodSharePage() {
  return (
    <AuthProvider>
      <FoodShareProvider>
        <FoodShareShell />
      </FoodShareProvider>
    </AuthProvider>
  )
}
