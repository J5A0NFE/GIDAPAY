"use client"

import { useEffect, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { X, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ONBOARDING_DONE_KEY } from "@/lib/constants/food-share"
import { useLocale } from "@/contexts/locale-context"

export function OnboardingBanner() {
  const { t } = useLocale()
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (typeof window === "undefined") return
    if (localStorage.getItem(ONBOARDING_DONE_KEY) === "1") return
    setVisible(true)
  }, [])

  const dismiss = () => {
    localStorage.setItem(ONBOARDING_DONE_KEY, "1")
    setVisible(false)
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          className="fixed top-20 left-4 right-4 z-40 mx-auto max-w-2xl"
        >
          <div className="glass rounded-2xl p-4 shadow-lg border border-primary/20 flex gap-3 items-start">
            <div className="w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm mb-1">{t("onboarding.title")}</p>
              <p className="text-xs text-muted-foreground mb-3">{t("onboarding.desc")}</p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" className="rounded-lg" onClick={dismiss}>
                  {t("onboarding.gotIt")}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-lg"
                  onClick={() => {
                    document.getElementById("how-it-works")?.scrollIntoView({ behavior: "smooth" })
                    dismiss()
                  }}
                >
                  {t("onboarding.learn")}
                </Button>
              </div>
            </div>
            <button
              type="button"
              className="p-1 text-muted-foreground hover:text-foreground"
              onClick={dismiss}
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
