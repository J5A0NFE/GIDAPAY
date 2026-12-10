"use client"

/**
 * Ayarlar paneli: tema (açık / koyu / sistem) ve vurgu rengi.
 * Tercihler yalnızca bu tarayıcıda saklanır. Tema next-themes ile yönetilir
 * (menüdeki tema düğmesiyle aynı kaynak). Kayıtlı vurgu rengi sayfa her
 * açıldığında yeniden uygulanır.
 */
import { useEffect, useState } from "react"
import { useTheme } from "next-themes"
import { Globe, Moon, Palette, Sun } from "lucide-react"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useLocale } from "@/contexts/locale-context"
import { ACCENT_COLOR_KEY } from "@/lib/constants/food-share"

const ACCENT_PRESETS = ["#16a34a", "#0d9488", "#2563eb", "#7c3aed", "#db2777", "#ea580c"]

function applyAccentColor(color: string) {
  document.documentElement.style.setProperty("--primary", color)
}

export function SettingsPanel({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useLocale()
  const { theme, setTheme } = useTheme()
  const [accent, setAccent] = useState<string | null>(null)

  // Kayıtlı vurgu rengini açılışta uygula (eski sürüm yalnızca seçim anında uyguluyordu).
  useEffect(() => {
    const stored = localStorage.getItem(ACCENT_COLOR_KEY)
    if (stored && ACCENT_PRESETS.includes(stored)) {
      setAccent(stored)
      applyAccentColor(stored)
    }
  }, [])

  const chooseAccent = (color: string) => {
    setAccent(color)
    localStorage.setItem(ACCENT_COLOR_KEY, color)
    applyAccentColor(color)
  }

  const resetAccent = () => {
    setAccent(null)
    localStorage.removeItem(ACCENT_COLOR_KEY)
    document.documentElement.style.removeProperty("--primary")
  }

  const themes = [
    { value: "light", label: t("settings.light"), icon: Sun },
    { value: "dark", label: t("settings.dark"), icon: Moon },
    { value: "system", label: t("settings.system"), icon: Globe },
  ]

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto p-0">
        <SheetHeader className="px-6 py-5 border-b border-border">
          <SheetTitle className="text-xl font-bold">{t("settings.title")}</SheetTitle>
          <SheetDescription className="text-sm">{t("settings.subtitle")}</SheetDescription>
        </SheetHeader>
        <div className="px-6 py-6 space-y-6">
          <section className="rounded-xl border border-border bg-card p-4">
            <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
              <Sun className="w-4 h-4 text-primary" />
              {t("settings.theme")}
            </h3>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t("settings.theme")}>
              {themes.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  role="radio"
                  aria-checked={theme === o.value}
                  onClick={() => setTheme(o.value)}
                  className={`flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-colors ${
                    theme === o.value ? "border-primary bg-primary/10" : "border-border hover:border-primary/50"
                  }`}
                >
                  <o.icon className="w-5 h-5" />
                  <span className="text-xs font-medium">{o.label}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-border bg-card p-4">
            <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
              <Palette className="w-4 h-4 text-primary" />
              {t("settings.accent")}
            </h3>
            <div className="flex gap-3 flex-wrap items-center">
              {ACCENT_PRESETS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`${t("settings.accent")} ${c}`}
                  aria-pressed={accent === c}
                  className={`w-9 h-9 rounded-xl border-2 transition-transform hover:scale-105 ${
                    accent === c ? "border-foreground scale-110" : "border-transparent"
                  }`}
                  style={{ backgroundColor: c }}
                  onClick={() => chooseAccent(c)}
                />
              ))}
              {accent && (
                <button type="button" className="text-xs text-muted-foreground underline" onClick={resetAccent}>
                  {t("settings.reset")}
                </button>
              )}
            </div>
          </section>

          <p className="text-xs text-muted-foreground">{t("settings.note")}</p>
        </div>
      </SheetContent>
    </Sheet>
  )
}
