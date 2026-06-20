"use client"

import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Leaf, Menu, X, Moon, Sun, MapPin, BarChart3, Plus, User, HelpCircle, Settings } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useAuthContext } from "@/contexts/auth-context"
import { useLocale } from "@/contexts/locale-context"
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

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20)
    window.addEventListener("scroll", handleScroll)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  const isDark = mounted && resolvedTheme === "dark"

  const navItems = [
    { href: "#how-it-works", label: t("nav.howItWorks"), icon: HelpCircle },
    { href: "#listings", label: t("nav.listings"), icon: Leaf },
    { href: "#map", label: t("nav.map"), icon: MapPin },
    { href: "#stats", label: t("nav.stats"), icon: BarChart3 },
    { href: "#add", label: t("nav.add"), icon: Plus },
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
          <motion.a
            href="#"
            className="flex items-center gap-2 group"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <motion.div
              className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center shadow-lg shadow-primary/30"
              whileHover={{ rotate: 10 }}
              transition={{ type: "spring", stiffness: 400 }}
            >
              <Leaf className="w-5 h-5 text-primary-foreground" />
            </motion.div>
            <BrandLogo />
          </motion.a>

          <nav className="hidden xl:flex items-center gap-1">
            {navItems.map((item, index) => (
              <motion.a
                key={item.href}
                href={item.href}
                className="relative px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors group"
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                whileHover={{ y: -2 }}
              >
                <span className="flex items-center gap-1.5">
                  <item.icon className="w-4 h-4" />
                  {item.label}
                </span>
              </motion.a>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <LocaleToggle />

            <motion.button
              type="button"
              onClick={onOpenHelp}
              className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              whileTap={{ scale: 0.98 }}
            >
              <HelpCircle className="w-4 h-4" />
              {t("nav.help")}
            </motion.button>

            <motion.button
              type="button"
              onClick={onOpenSettings}
              className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              whileTap={{ scale: 0.98 }}
            >
              <Settings className="w-4 h-4" />
              Ayarlar
            </motion.button>

            <motion.button
              type="button"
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
              className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-xl bg-muted/50 border border-border/50 cursor-pointer hover:bg-muted transition-colors"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={onOpenAuth}
            >
              <User className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm font-medium">
                {profile?.username ?? (user ? t("nav.account") : t("nav.signIn"))}
              </span>
            </motion.button>

            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
              <Button
                className="hidden sm:flex bg-gradient-to-r from-primary to-secondary hover:shadow-lg hover:shadow-primary/30 transition-all duration-300 rounded-xl font-semibold"
                asChild
              >
                <a href="#add">
                  <Plus className="w-4 h-4 mr-2" />
                  {t("nav.shareFood")}
                </a>
              </Button>
            </motion.div>

            <motion.button
              type="button"
              className="xl:hidden p-2.5 rounded-xl bg-muted hover:bg-muted/80 transition-colors"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              whileTap={{ scale: 0.95 }}
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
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
              {navItems.map((item, index) => (
                <motion.a
                  key={item.href}
                  href={item.href}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-muted transition-colors"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  <item.icon className="w-5 h-5 text-primary" />
                  <span className="font-medium">{item.label}</span>
                </motion.a>
              ))}
              <Button
                className="w-full bg-gradient-to-r from-primary to-secondary rounded-xl font-semibold mt-2"
                asChild
              >
                <a href="#add" onClick={() => setIsMobileMenuOpen(false)}>
                  <Plus className="w-4 h-4 mr-2" />
                  {t("nav.shareFood")}
                </a>
              </Button>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  )
}
