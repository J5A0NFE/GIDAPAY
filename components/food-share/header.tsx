"use client"

import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Leaf, Menu, X, Moon, Sun, MapPin, Plus, User, HelpCircle, Settings, CalendarCheck, Search, MessageCircle, Store } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { useAuthContext } from "@/contexts/auth-context"
import { useLocale } from "@/contexts/locale-context"
import { useInbox } from "@/contexts/inbox-context"
import { useTheme } from "next-themes"
import { BrandLogo } from "./brand-logo"
import { LocaleToggle } from "./locale-toggle"

interface HeaderProps {
  onOpenAuth: () => void
  onOpenHelp: () => void
  onOpenSettings: () => void
}

export function Header({ onOpenAuth, onOpenHelp, onOpenSettings }: HeaderProps) {
  const [isScrolled, setIsScrolled] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const { profile, user } = useAuthContext()
  const { t } = useLocale()
  const { unreadCount } = useInbox()

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20)
    window.addEventListener("scroll", handleScroll)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  const isDark = mounted && resolvedTheme === "dark"

  // Ana sayfa bölümleri "/#..." ile, ayrı sayfalar kendi yollarıyla bağlanır;
  // böylece menü her sayfadan çalışır. Kişisel sayfalar yalnızca girişte görünür.
  const navItems = [
    { href: "/#listings", label: t("nav.explore"), icon: Search },
    { href: "/#map", label: t("nav.map"), icon: MapPin },
    { href: "/mahalle", label: t("nav.neighborhood"), icon: Store },
    ...(user
      ? [
          { href: "/mesajlar", label: t("nav.messages"), icon: MessageCircle, badge: unreadCount },
          { href: "/rezervasyonlarim", label: t("nav.reservations"), icon: CalendarCheck },
          { href: "/profil", label: t("nav.profile"), icon: User },
        ]
      : []),
  ]

  return (
    <motion.header
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      transition={{ type: "spring", stiffness: 100, damping: 20 }}
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${
        isScrolled
          ? "bg-background/80 backdrop-blur-xl border-b border-border/50 shadow-lg shadow-primary/5"
          : "bg-transparent"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 lg:h-20">
          <Link href="/" className="flex items-center gap-2 group" aria-label="GıdaPay">
            <motion.div
              className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center shadow-lg shadow-primary/30"
              whileHover={{ rotate: 10 }}
              transition={{ type: "spring", stiffness: 400 }}
            >
              <Leaf className="w-5 h-5 text-primary-foreground" />
            </motion.div>
            <BrandLogo />
          </Link>

          <nav className="hidden xl:flex items-center gap-1">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="relative px-2.5 py-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors group whitespace-nowrap"
              >
                <span className="flex items-center gap-1.5">
                  <item.icon className="w-4 h-4" />
                  {item.label}
                  <UnreadBadge count={"badge" in item ? item.badge : 0} />
                </span>
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <LocaleToggle />

            <motion.button
              type="button"
              onClick={onOpenHelp}
              aria-label={t("nav.help")}
              title={t("nav.help")}
              className="hidden sm:flex items-center gap-1.5 p-2.5 2xl:px-3 rounded-xl text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              whileTap={{ scale: 0.98 }}
            >
              <HelpCircle className="w-4 h-4" />
              <span className="hidden 2xl:inline">{t("nav.help")}</span>
            </motion.button>

            <motion.button
              type="button"
              onClick={onOpenSettings}
              aria-label={t("nav.settings")}
              title={t("nav.settings")}
              className="hidden sm:flex items-center gap-1.5 p-2.5 2xl:px-3 rounded-xl text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              whileTap={{ scale: 0.98 }}
            >
              <Settings className="w-4 h-4" />
              <span className="hidden 2xl:inline">{t("nav.settings")}</span>
            </motion.button>

            <motion.button
              type="button"
              aria-label="Theme"
              onClick={() => setTheme(isDark ? "light" : "dark")}
              className="p-2.5 rounded-xl bg-muted hover:bg-muted/80 transition-colors"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              {mounted && isDark ? (
                <Sun className="w-5 h-5 text-accent" />
              ) : (
                <Moon className="w-5 h-5 text-muted-foreground" />
              )}
            </motion.button>

            <motion.button
              type="button"
              aria-label={profile?.username ?? (user ? t("nav.account") : t("nav.signIn"))}
              title={profile?.username ?? undefined}
              className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-xl bg-muted/50 border border-border/50 cursor-pointer hover:bg-muted transition-colors"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={onOpenAuth}
            >
              <User className="w-4 h-4 text-muted-foreground" />
              <span className={`text-sm font-medium max-w-28 truncate ${user ? "hidden 2xl:inline" : ""}`}>
                {profile?.username ?? (user ? t("nav.account") : t("nav.signIn"))}
              </span>
            </motion.button>

            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
              <Button
                className="hidden sm:flex bg-gradient-to-r from-primary to-secondary hover:shadow-lg hover:shadow-primary/30 transition-all duration-300 rounded-xl font-semibold"
                asChild
              >
                <Link href="/#add">
                  <Plus className="w-4 h-4 mr-2" />
                  {t("nav.shareFood")}
                </Link>
              </Button>
            </motion.div>

            <motion.button
              type="button"
              className="relative xl:hidden p-2.5 rounded-xl bg-muted hover:bg-muted/80 transition-colors"
              aria-label="Menu"
              aria-expanded={isMobileMenuOpen}
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              whileTap={{ scale: 0.95 }}
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              {unreadCount > 0 && !isMobileMenuOpen && (
                <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-destructive" aria-label={t("chat.unread", { count: unreadCount })} />
              )}
            </motion.button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
            className="xl:hidden bg-background/95 backdrop-blur-xl border-b border-border"
          >
            <nav className="max-w-7xl mx-auto px-4 py-4 flex flex-col gap-2">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-muted transition-colors"
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  <item.icon className="w-5 h-5 text-primary" />
                  <span className="font-medium">{item.label}</span>
                  <UnreadBadge count={"badge" in item ? item.badge : 0} />
                </Link>
              ))}
              {/* Mobilde gizlenen hesap / yardım / ayarlar düğmeleri burada da erişilebilir. */}
              <button
                type="button"
                className="flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-muted transition-colors text-left"
                onClick={() => {
                  setIsMobileMenuOpen(false)
                  onOpenAuth()
                }}
              >
                <User className="w-5 h-5 text-primary" />
                <span className="font-medium">
                  {profile?.username ?? (user ? t("nav.account") : t("nav.signIn"))}
                </span>
              </button>
              <button
                type="button"
                className="flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-muted transition-colors text-left"
                onClick={() => {
                  setIsMobileMenuOpen(false)
                  onOpenHelp()
                }}
              >
                <HelpCircle className="w-5 h-5 text-primary" />
                <span className="font-medium">{t("nav.help")}</span>
              </button>
              <button
                type="button"
                className="flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-muted transition-colors text-left"
                onClick={() => {
                  setIsMobileMenuOpen(false)
                  onOpenSettings()
                }}
              >
                <Settings className="w-5 h-5 text-primary" />
                <span className="font-medium">{t("nav.settings")}</span>
              </button>
              <Button
                className="w-full bg-gradient-to-r from-primary to-secondary rounded-xl font-semibold mt-2"
                asChild
              >
                <Link href="/#add" onClick={() => setIsMobileMenuOpen(false)}>
                  <Plus className="w-4 h-4 mr-2" />
                  {t("nav.shareFood")}
                </Link>
              </Button>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  )
}

/** Okunmamış mesaj rozeti (0 ise gösterilmez). */
function UnreadBadge({ count }: { count?: number }) {
  if (!count) return null
  return (
    <span className="min-w-5 h-5 px-1.5 rounded-full bg-primary text-primary-foreground text-[11px] font-bold inline-flex items-center justify-center">
      {count > 99 ? "99+" : count}
    </span>
  )
}
