"use client"

import { useEffect, useState } from "react"
import { Header } from "@/components/food-share/header"
import { Hero } from "@/components/food-share/hero"
import { HowItWorks } from "@/components/food-share/how-it-works"
import { FeaturesSection } from "@/components/food-share/features-section"
import { UserPanel } from "@/components/food-share/user-panel"
import { DashboardStats } from "@/components/food-share/dashboard-stats"
import { CityLeaderboard } from "@/components/food-share/city-leaderboard"
import { FoodListings } from "@/components/food-share/food-listings"
import { MapSection } from "@/components/food-share/map-section"
import { ShareForm } from "@/components/food-share/share-form"
import { Footer } from "@/components/food-share/footer"
import { HelpPanel } from "@/components/food-share/help-panel"
import { SettingsPanel } from "@/components/food-share/settings-panel"
import { OnboardingBanner } from "@/components/food-share/onboarding-banner"
import { AuthProvider } from "@/contexts/auth-context"
import { LocaleProvider } from "@/contexts/locale-context"
import { FoodShareProvider } from "@/contexts/food-share-context"
import { AuthDialog } from "@/components/food-share/auth-dialog"

function GidaPayShell() {
  const [authOpen, setAuthOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get("help") === "1") setHelpOpen(true)
  }, [])

  return (
    <>
      <OnboardingBanner />
      <Header onOpenAuth={() => setAuthOpen(true)} onOpenHelp={() => setHelpOpen(true)} onOpenSettings={() => setSettingsOpen(true)} />
      <main className="min-h-screen">
        <Hero />
        <HowItWorks />
        <FeaturesSection />
        <UserPanel onOpenAuth={() => setAuthOpen(true)} />
        <DashboardStats />
        <CityLeaderboard />
        <FoodListings />
        <MapSection />
        <ShareForm />
      </main>
      <Footer onOpenHelp={() => setHelpOpen(true)} />
      <AuthDialog open={authOpen} onOpenChange={setAuthOpen} />
      <HelpPanel open={helpOpen} onOpenChange={setHelpOpen} />
      <SettingsPanel open={settingsOpen} onOpenChange={setSettingsOpen} />
    </>
  )
}

export default function HomePage() {
  return (
    <LocaleProvider>
      <AuthProvider>
        <FoodShareProvider>
          <GidaPayShell />
        </FoodShareProvider>
      </AuthProvider>
    </LocaleProvider>
  )
}
