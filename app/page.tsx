"use client"

import { Hero } from "@/components/food-share/hero"
import { HowItWorks } from "@/components/food-share/how-it-works"
import { ImpactStats } from "@/components/food-share/impact-stats"
import { FoodListings } from "@/components/food-share/food-listings"
import { MapSection } from "@/components/food-share/map-section"
import { ShareForm } from "@/components/food-share/share-form"

/**
 * Ana sayfa. Sıra, kullanıcının en çok aradığına göre: ilanlar ve harita önce,
 * ardından ilan paylaşma formu, nasıl çalışır ve toplumsal etki.
 * Ortak menü ve sağlayıcılar app/layout.tsx → AppShell içindedir.
 */
export default function HomePage() {
  return (
    <>
      <Hero />
      <FoodListings />
      <MapSection />
      <ShareForm />
      <HowItWorks />
      <ImpactStats />
    </>
  )
}
