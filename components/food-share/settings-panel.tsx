"use client"

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useLocale } from "@/contexts/locale-context"
import { useAuthContext } from "@/contexts/auth-context"
import { ACCENT_COLOR_KEY } from "@/lib/constants/food-share"
import { useEffect, useState } from "react"
import { Palette, User, Bell, Globe, Moon, Sun } from "lucide-react"

interface SettingsPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const ACCENT_PRESETS = [
  "#16a34a",
  "#0d9488",
  "#2563eb",
  "#7c3aed",
  "#db2777",
  "#ea580c",
]

const THEME_OPTIONS = [
  { value: "light", label: "Açık", icon: Sun },
  { value: "dark", label: "Koyu", icon: Moon },
  { value: "system", label: "Sistem", icon: Globe },
]

export function SettingsPanel({ open, onOpenChange }: SettingsPanelProps) {
  const { t } = useLocale()
  const { user, profile } = useAuthContext()
  const [accent, setAccent] = useState("#16a34a")
  const [theme, setTheme] = useState("system")
  const [username, setUsername] = useState("")
  const [email, setEmail] = useState("")

  useEffect(() => {
    const storedAccent = localStorage.getItem(ACCENT_COLOR_KEY)
    if (storedAccent) setAccent(storedAccent)
    const storedTheme = localStorage.getItem("theme")
    if (storedTheme) setTheme(storedTheme)
    if (profile?.username) setUsername(profile.username)
    if (user?.email) setEmail(user.email)
  }, [profile, user])

  const applyAccent = (color: string) => {
    setAccent(color)
    localStorage.setItem(ACCENT_COLOR_KEY, color)
    document.documentElement.style.setProperty("--primary", color)
  }

  const applyTheme = (newTheme: string) => {
    setTheme(newTheme)
    localStorage.setItem("theme", newTheme)
    if (newTheme === "system") {
      localStorage.removeItem("theme")
      if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
        document.documentElement.classList.add("dark")
      } else {
        document.documentElement.classList.remove("dark")
      }
    } else if (newTheme === "dark") {
      document.documentElement.classList.add("dark")
    } else {
      document.documentElement.classList.remove("dark")
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto p-0">
        <div className="h-full flex flex-col">
          <SheetHeader className="px-6 py-5 border-b border-border bg-gradient-to-r from-primary/10 to-transparent">
            <SheetTitle className="text-xl font-bold">Ayarlar</SheetTitle>
            <SheetDescription className="text-sm">Kişiselleştirme ve tercihler</SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
            <section className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-primary mb-4 flex items-center gap-2">
                <User className="w-4 h-4" />
                Profil Bilgileri
              </h3>
              <div className="space-y-3">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Kullanıcı Adı</label>
                  <Input value={username} disabled className="bg-muted/50" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">E-posta</label>
                  <Input value={email} disabled className="bg-muted/50" />
                </div>
                {profile && (
                  <div className="pt-2">
                    <span className="text-xs text-muted-foreground">Puan: </span>
                    <span className="font-bold text-primary">{profile.score}</span>
                  </div>
                )}
              </div>
            </section>

            <section className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-primary mb-4 flex items-center gap-2">
                <Palette className="w-4 h-4" />
                Tema Rengi
              </h3>
              <div className="flex gap-3 flex-wrap">
                {ACCENT_PRESETS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    title={c}
                    aria-label={`Select accent color ${c}`}
                    className={`w-10 h-10 rounded-xl border-2 transition-all hover:scale-105 ${
                      accent === c ? "border-foreground scale-110 shadow-md" : "border-transparent"
                    }`}
                    style={{ backgroundColor: c }}
                    onClick={() => applyAccent(c)}
                  />
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-primary mb-4 flex items-center gap-2">
                <Sun className="w-4 h-4" />
                Tema Modu
              </h3>
              <div className="grid grid-cols-3 gap-2">
                {THEME_OPTIONS.map((opt) => {
                  const Icon = opt.icon
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => applyTheme(opt.value)}
                      className={`flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all ${
                        theme === opt.value
                          ? "border-primary bg-primary/10"
                          : "border-border hover:border-primary/50"
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                      <span className="text-xs font-medium">{opt.label}</span>
                    </button>
                  )
                })}
              </div>
            </section>

            <section className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-primary mb-4 flex items-center gap-2">
                <Bell className="w-4 h-4" />
                Bildirimler
              </h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm">Yeni mesaj bildirimleri</span>
                  <button
                    type="button"
                    className="w-12 h-6 rounded-full bg-primary relative transition-colors"
                    onClick={() => {}}
                  >
                    <span className="absolute right-1 top-1 w-4 h-4 rounded-full bg-white shadow" />
                  </button>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Rezervasyon bildirimleri</span>
                  <button
                    type="button"
                    className="w-12 h-6 rounded-full bg-primary relative transition-colors"
                    onClick={() => {}}
                  >
                    <span className="absolute right-1 top-1 w-4 h-4 rounded-full bg-white shadow" />
                  </button>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">E-posta bildirimleri</span>
                  <button
                    type="button"
                    className="w-12 h-6 rounded-full bg-muted relative transition-colors"
                    onClick={() => {}}
                  >
                    <span className="absolute left-1 top-1 w-4 h-4 rounded-full bg-white shadow" />
                  </button>
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm">
              <p className="text-muted-foreground">
                Bu ayarlar tarayıcınızda saklanır. Giriş yaptığınız her cihazda ayarları yeniden yapmanız gerekebilir.
              </p>
            </section>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
