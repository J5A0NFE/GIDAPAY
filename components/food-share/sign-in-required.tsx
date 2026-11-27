"use client"

import { Lock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useLocale } from "@/contexts/locale-context"
import { useOpenAuth } from "./app-shell"

/** Giriş gerektiren sayfalarda oturum yoksa gösterilen kutu. */
export function SignInRequired() {
  const { t } = useLocale()
  const openAuth = useOpenAuth()
  return (
    <div className="glass rounded-2xl p-8 text-center space-y-4">
      <Lock className="w-8 h-8 mx-auto text-muted-foreground" />
      <p className="text-muted-foreground">{t("common.signInToContinue")}</p>
      <Button onClick={openAuth}>{t("common.signIn")}</Button>
    </div>
  )
}
