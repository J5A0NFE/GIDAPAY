"use client"

/**
 * Tüm sayfalarda ortak olan iskelet: sağlayıcılar (dil, oturum, veri),
 * üst menü, alt bilgi ve global diyaloglar (giriş, yardım, ayarlar).
 *
 * Önceden bunlar yalnızca ana sayfada tanımlıydı. Rezervasyonlarım ve
 * Profilim gibi yeni sayfalar da aynı oturumu ve menüyü kullanabilsin diye
 * kök layout'a taşındı.
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { Header } from "@/components/food-share/header"
import { Footer } from "@/components/food-share/footer"
import { HelpPanel } from "@/components/food-share/help-panel"
import { SettingsPanel } from "@/components/food-share/settings-panel"
import { OnboardingBanner } from "@/components/food-share/onboarding-banner"
import { AuthDialog } from "@/components/food-share/auth-dialog"
import { AuthProvider } from "@/contexts/auth-context"
import { LocaleProvider } from "@/contexts/locale-context"
import { FoodShareProvider } from "@/contexts/food-share-context"
import { InboxProvider } from "@/contexts/inbox-context"

/** Herhangi bir bileşenin giriş diyaloğunu açabilmesi için. */
const AuthDialogContext = createContext<() => void>(() => {})
export const useOpenAuth = () => useContext(AuthDialogContext)

function Shell({ children }: { children: ReactNode }) {
  const [authOpen, setAuthOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get("help") === "1") setHelpOpen(true)
  }, [])

  return (
    <AuthDialogContext.Provider value={() => setAuthOpen(true)}>
      <OnboardingBanner />
      <Header
        onOpenAuth={() => setAuthOpen(true)}
        onOpenHelp={() => setHelpOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />
      <main className="min-h-screen">{children}</main>
      <Footer onOpenHelp={() => setHelpOpen(true)} />
      <AuthDialog open={authOpen} onOpenChange={setAuthOpen} />
      <HelpPanel open={helpOpen} onOpenChange={setHelpOpen} />
      <SettingsPanel open={settingsOpen} onOpenChange={setSettingsOpen} />
    </AuthDialogContext.Provider>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <LocaleProvider>
      <AuthProvider>
        <FoodShareProvider>
          <InboxProvider>
            <Shell>{children}</Shell>
          </InboxProvider>
        </FoodShareProvider>
      </AuthProvider>
    </LocaleProvider>
  )
}
