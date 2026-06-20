"use client"

import { motion } from "framer-motion"
import { Leaf, Heart, Mail } from "lucide-react"
import { useLocale } from "@/contexts/locale-context"
import { BrandLogo } from "./brand-logo"

export function Footer({ onOpenHelp }: { onOpenHelp?: () => void }) {
  const { t } = useLocale()

  type FooterLink = { label: string; href: string; onClick?: () => void }

  const footerLinks: {
    platform: FooterLink[]
    company: FooterLink[]
    support: FooterLink[]
  } = {
    platform: [
      { label: t("footer.howItWorks"), href: "#how-it-works" },
      { label: t("footer.browseListings"), href: "#listings" },
      { label: t("footer.shareFood"), href: "#add" },
      { label: t("footer.communityMap"), href: "#map" },
    ],
    company: [
      { label: t("footer.about"), href: "#features" },
      { label: t("footer.mission"), href: "#how-it-works" },
      { label: t("footer.impact"), href: "#stats" },
      { label: t("footer.faq"), href: "#", onClick: onOpenHelp },
    ],
    support: [
      { label: t("footer.help"), href: "#faq" },
      { label: t("footer.contact"), href: "mailto:destek@gidapay.app" },
    { label: t("footer.report"), href: "#", onClick: onOpenHelp },
    { label: t("footer.safety"), href: "#", onClick: onOpenHelp },
    ],
  }

  return (
    <footer className="relative bg-gradient-to-br from-primary via-primary to-secondary overflow-hidden">
      <div className="absolute inset-0">
        <div className="absolute top-0 left-0 w-96 h-96 bg-white/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-0 w-72 h-72 bg-white/5 rounded-full blur-3xl" />
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-8 lg:gap-12">
          <div className="col-span-2 lg:col-span-1">
            <motion.a
              href="#"
              className="flex items-center gap-2 mb-4"
              whileHover={{ scale: 1.02 }}
            >
              <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
                <Leaf className="w-5 h-5 text-white" />
              </div>
              <BrandLogo className="text-xl font-bold text-white" accentClassName="text-accent" />
            </motion.a>
            <p className="text-white/70 text-sm leading-relaxed mb-6">{t("footer.tagline")}</p>
            <a
              href="mailto:destek@gidapay.app"
              className="inline-flex items-center gap-2 text-white/80 hover:text-white text-sm"
            >
              <Mail className="w-4 h-4" />
              destek@gidapay.app
            </a>
          </div>

          <div>
            <h4 className="font-bold text-white mb-4">{t("footer.platform")}</h4>
            <ul className="space-y-3">
              {footerLinks.platform.map((link) => (
                <li key={link.href + link.label}>
                  {link.onClick ? (
                    <button
                      type="button"
                      onClick={link.onClick}
                      className="text-white/70 hover:text-white text-sm transition-colors"
                    >
                      {link.label}
                    </button>
                  ) : (
                    <a
                      href={link.href}
                      className="text-white/70 hover:text-white text-sm transition-colors"
                    >
                      {link.label}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-bold text-white mb-4">{t("footer.company")}</h4>
            <ul className="space-y-3">
              {footerLinks.company.map((link) => (
                <li key={link.href + link.label}>
                  <a
                    href={link.href}
                    className="text-white/70 hover:text-white text-sm transition-colors"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-bold text-white mb-4">{t("footer.support")}</h4>
            <ul className="space-y-3">
              {footerLinks.support.map((link) => (
                <li key={link.href + link.label}>
                  {link.onClick ? (
                    <button
                      type="button"
                      onClick={link.onClick}
                      className="text-white/70 hover:text-white text-sm transition-colors text-left"
                    >
                      {link.label}
                    </button>
                  ) : (
                    <a
                      href={link.href}
                      className="text-white/70 hover:text-white text-sm transition-colors"
                    >
                      {link.label}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div className="col-span-2 md:col-span-4 lg:col-span-1">
            <h4 className="font-bold text-white mb-4">{t("footer.stayUpdated")}</h4>
            <p className="text-white/70 text-sm mb-4">{t("footer.newsletter")}</p>
            <div className="flex gap-2">
              <input
                type="email"
                placeholder={t("footer.emailPlaceholder")}
                className="flex-1 px-4 py-2 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-white/50 focus:outline-none focus:border-white/40 text-sm"
              />
              <motion.button
                type="button"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="px-4 py-2 rounded-xl bg-accent text-accent-foreground font-semibold text-sm"
              >
                {t("footer.subscribe")}
              </motion.button>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-white/10 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-white/60 text-sm">{t("footer.rights")}</p>
          <div className="flex items-center gap-2 text-white/60 text-sm">
            <span>{t("footer.madeWith")}</span>
            <motion.div
              animate={{ scale: [1, 1.2, 1] }}
              transition={{ duration: 1, repeat: Infinity }}
            >
              <Heart className="w-4 h-4 text-accent fill-accent" />
            </motion.div>
            <span>{t("footer.forCommunities")}</span>
          </div>
          <div className="flex items-center gap-4">
            <a href="#safety" className="text-white/60 hover:text-white text-sm transition-colors">
              {t("footer.privacy")}
            </a>
            <a href="#faq" className="text-white/60 hover:text-white text-sm transition-colors">
              {t("footer.terms")}
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}
