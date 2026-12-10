"use client"

/**
 * Alt bilgi. Yalnızca çalışan bağlantılar bulunur: uygulama sayfaları ve
 * yardım paneli. (Eski sürümdeki çalışmayan bülten formu ve var olmayan
 * bölümlere giden bağlantılar kaldırıldı.)
 */
import Link from "next/link"
import { Leaf, Mail } from "lucide-react"
import { useLocale } from "@/contexts/locale-context"
import { BrandLogo } from "./brand-logo"

export function Footer({ onOpenHelp }: { onOpenHelp: () => void }) {
  const { t } = useLocale()

  const links: { label: string; href: string }[] = [
    { label: t("nav.explore"), href: "/#listings" },
    { label: t("nav.map"), href: "/#map" },
    { label: t("nav.neighborhood"), href: "/mahalle" },
    { label: t("nav.shareFood"), href: "/#add" },
    { label: t("footer.impact"), href: "/#stats" },
  ]

  return (
    <footer className="bg-gradient-to-br from-primary via-primary to-secondary text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid gap-8 md:grid-cols-3">
        <div>
          <Link href="/" className="flex items-center gap-2 mb-3">
            <span className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
              <Leaf className="w-5 h-5 text-white" />
            </span>
            <BrandLogo className="text-xl font-bold text-white" accentClassName="text-accent" />
          </Link>
          <p className="text-white/80 text-sm leading-relaxed">{t("footer.tagline")}</p>
        </div>

        <nav aria-label={t("footer.platform")}>
          <h2 className="font-bold mb-3">{t("footer.platform")}</h2>
          <ul className="grid grid-cols-2 gap-2 text-sm">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="text-white/80 hover:text-white">{l.label}</Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <h2 className="font-bold mb-3">{t("footer.support")}</h2>
          <ul className="space-y-2 text-sm">
            <li>
              <button type="button" onClick={onOpenHelp} className="text-white/80 hover:text-white">
                {t("footer.help")} · {t("footer.safety")}
              </button>
            </li>
            <li>
              <a href="mailto:destek@gidapay.app" className="inline-flex items-center gap-2 text-white/80 hover:text-white">
                <Mail className="w-4 h-4" />
                destek@gidapay.app
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/15 py-4 text-center text-xs text-white/70">{t("footer.rights")}</div>
    </footer>
  )
}
