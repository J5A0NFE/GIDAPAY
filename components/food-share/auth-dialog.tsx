"use client"

import { useEffect, useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useAuthContext } from "@/contexts/auth-context"
import { getAdminEmails } from "@/lib/constants/food-share"
import {
  deleteListingAdmin,
  fetchAdminListingsPreview,
} from "@/lib/api/listings"
import { fetchAdminUsersPreview } from "@/lib/api/profiles"
import { useFoodShare } from "@/contexts/food-share-context"
import { useLocale } from "@/contexts/locale-context"
import { toast } from "sonner"
import Link from "next/link"
import { useErrorMessage } from "@/hooks/use-error-message"

type Tab = "login" | "register" | "profile" | "admin"

interface AuthDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AuthDialog({ open, onOpenChange }: AuthDialogProps) {
  const { user, profile, signInWithPassword, signUp, signOut, signInWithGoogle } =
    useAuthContext()
  const { refreshListings } = useFoodShare()
  const { t } = useLocale()
  const toMessage = useErrorMessage()

  const [tab, setTab] = useState<Tab>("login")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [regUser, setRegUser] = useState("")
  const [regEmail, setRegEmail] = useState("")
  const [regPass, setRegPass] = useState("")
  const [err, setErr] = useState("")
  const [regErr, setRegErr] = useState("")
  const [busy, setBusy] = useState(false)

  const [adminListings, setAdminListings] = useState<
    { id: string; name: string; owner_username: string | null; status: string }[]
  >([])
  const [adminUsers, setAdminUsers] = useState<
    { username: string; score: number }[]
  >([])

  const isAdmin =
    !!user?.email &&
    getAdminEmails().includes(user.email.toLowerCase())

  useEffect(() => {
    if (open && user) setTab("profile")
    if (open && !user) setTab("login")
  }, [open, user])

  const handleOpenChange = (v: boolean) => {
    if (!v) {
      setErr("")
      setRegErr("")
    }
    onOpenChange(v)
  }

  const login = async () => {
    setErr("")
    if (!email.trim() || !password) {
      setErr(t("auth.errRequired"))
      return
    }
    setBusy(true)
    const { error } = await signInWithPassword(email.trim(), password)
    setBusy(false)
    if (error) {
      setErr(
        error.message.includes("Invalid login")
          ? t("auth.errInvalid")
          : error.message
      )
      return
    }
    setEmail("")
    setPassword("")
    onOpenChange(false)
  }

  const register = async () => {
    setRegErr("")
    if (!regUser.trim() || !regEmail.trim() || !regPass) {
      setRegErr(t("auth.regErrRequired"))
      return
    }
    if (regUser.trim().length < 3) {
      setRegErr("Kullanıcı adı en az 3 karakter olmalı")
      return
    }
    if (!/^[a-zA-Z0-9_]+$/.test(regUser.trim())) {
      setRegErr("Kullanıcı adı sadece harf, rakam ve alt çizgi içerebilir")
      return
    }
    if (regPass.length < 6) {
      setRegErr(t("auth.regErrPassword"))
      return
    }
    setBusy(true)
    const { error } = await signUp(regEmail.trim(), regPass, regUser.trim())
    setBusy(false)
    if (error) {
      setRegErr(error.message)
      return
    }
    setRegUser("")
    setRegEmail("")
    setRegPass("")
    setRegErr(t("auth.regSuccess"))
    setTab("login")
  }

  const logout = async () => {
    await signOut()
    setTab("login")
    onOpenChange(false)
  }

  const loadAdmin = async () => {
    const { data: listings } = await fetchAdminListingsPreview()
    const { data: users } = await fetchAdminUsersPreview()
    setAdminListings(
      (listings as typeof adminListings) ?? []
    )
    setAdminUsers((users as typeof adminUsers) ?? [])
  }

  const adminDelete = async (id: string) => {
    if (!confirm(t("auth.deleteConfirm"))) return
    const { error } = await deleteListingAdmin(id)
    if (error) {
      toast.error(toMessage(error.message))
      return
    }
    await refreshListings()
    await loadAdmin()
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span>👤</span> {t("auth.title")}
          </DialogTitle>
        </DialogHeader>

        {!user ? (
          <>
            <div className="flex gap-2">
              <Button
                type="button"
                variant={tab === "login" ? "default" : "outline"}
                className="flex-1"
                onClick={() => setTab("login")}
              >
                {t("auth.signIn")}
              </Button>
              <Button
                type="button"
                variant={tab === "register" ? "default" : "outline"}
                className="flex-1"
                onClick={() => setTab("register")}
              >
                {t("auth.register")}
              </Button>
            </div>

            {tab === "login" && (
              <div className="space-y-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => signInWithGoogle()}
                >
                  {t("auth.google")}
                </Button>
                <p className="text-xs text-center text-muted-foreground">{t("auth.or")}</p>
                <Input
                  type="email"
                  placeholder={t("auth.email")}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <Input
                  type="password"
                  placeholder={t("auth.password")}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                {err && <p className="text-sm text-destructive">{err}</p>}
                <Button className="w-full" disabled={busy} onClick={login}>
                  {busy ? "…" : t("auth.signIn")}
                </Button>
              </div>
            )}

            {tab === "register" && (
              <div className="space-y-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => signInWithGoogle()}
                >
                  {t("auth.googleRegister")}
                </Button>
                <p className="text-xs text-center text-muted-foreground">{t("auth.or")}</p>
                <Input
                  placeholder={t("auth.username")}
                  value={regUser}
                  onChange={(e) => setRegUser(e.target.value)}
                />
                <Input
                  type="email"
                  placeholder={t("auth.email")}
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                />
                <Input
                  type="password"
                  placeholder={t("auth.passwordMin")}
                  value={regPass}
                  onChange={(e) => setRegPass(e.target.value)}
                />
                {regErr && (
                  <p
                    className={`text-sm ${
                      regErr === t("auth.regSuccess") ? "text-primary" : "text-destructive"
                    }`}
                  >
                    {regErr}
                  </p>
                )}
                <Button className="w-full" disabled={busy} onClick={register}>
                  {busy ? "…" : t("auth.createAccount")}
                </Button>
              </div>
            )}
          </>
        ) : (
          <>
            {tab !== "admin" && (
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-muted-foreground">{t("auth.signedInAs")}</p>
                  <p className="font-semibold">{profile?.username ?? user.email}</p>
                  <p className="mt-2 text-3xl font-bold text-primary">
                    {profile?.score ?? 0}{" "}
                    <span className="text-sm font-normal text-muted-foreground">
                      {t("auth.points")}
                    </span>
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" asChild onClick={() => onOpenChange(false)}>
                    <Link href="/profil">{t("nav.profile")}</Link>
                  </Button>
                  <Button variant="outline" asChild onClick={() => onOpenChange(false)}>
                    <Link href="/rezervasyonlarim">{t("nav.reservations")}</Link>
                  </Button>
                </div>
                {isAdmin && (
                  <Button
                    variant="outline"
                    className="w-full border-destructive/40 text-destructive"
                    onClick={() => {
                      setTab("admin")
                      void loadAdmin()
                    }}
                  >
                    {t("auth.adminPanel")}
                  </Button>
                )}
                <div className="flex gap-2">
                  <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
                    {t("auth.close")}
                  </Button>
                  <Button variant="destructive" className="flex-1" onClick={logout}>
                    {t("auth.signOut")}
                  </Button>
                </div>
              </div>
            )}

            {tab === "admin" && isAdmin && (
              <div className="space-y-3 max-h-[60vh] overflow-y-auto">
                <Button variant="ghost" size="sm" onClick={() => setTab("profile")}>
                  ← Back
                </Button>
                <p className="text-xs font-semibold uppercase text-muted-foreground">
                  {t("auth.recentListings")}
                </p>
                <ul className="space-y-2 text-sm">
                  {adminListings.map((l) => (
                    <li
                      key={l.id}
                      className="flex items-center justify-between gap-2 border-b border-border pb-2"
                    >
                      <span className="truncate">{l.name}</span>
                      <Button
                        size="sm"
                        variant="destructive"
                        className="shrink-0"
                        onClick={() => adminDelete(l.id)}
                      >
                        {t("auth.delete")}
                      </Button>
                    </li>
                  ))}
                </ul>
                <p className="text-xs font-semibold uppercase text-muted-foreground pt-2">
                  {t("auth.usersByScore")}
                </p>
                <ul className="text-sm space-y-1">
                  {adminUsers.map((u) => (
                    <li key={u.username}>
                      {u.username}: <strong>{u.score}p</strong>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
