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

type Tab = "login" | "register" | "profile" | "admin"

interface AuthDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AuthDialog({ open, onOpenChange }: AuthDialogProps) {
  const { user, profile, signInWithPassword, signUp, signOut, signInWithGoogle } =
    useAuthContext()
  const { refreshListings } = useFoodShare()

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
      setErr("Email and password are required.")
      return
    }
    setBusy(true)
    const { error } = await signInWithPassword(email.trim(), password)
    setBusy(false)
    if (error) {
      setErr(
        error.message.includes("Invalid login")
          ? "Invalid email or password."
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
      setRegErr("All fields are required.")
      return
    }
    if (regPass.length < 6) {
      setRegErr("Password must be at least 6 characters.")
      return
    }
    setBusy(true)
    const { error } = await signUp(regEmail.trim(), regPass, regUser.trim())
    setBusy(false)
    if (error) {
      setRegErr(error.message)
      return
    }
    setRegErr("Success! You can sign in now.")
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
    if (!confirm("Delete this listing?")) return
    const { error } = await deleteListingAdmin(id)
    if (error) {
      alert(error.message)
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
            <span>👤</span> Account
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
                Sign in
              </Button>
              <Button
                type="button"
                variant={tab === "register" ? "default" : "outline"}
                className="flex-1"
                onClick={() => setTab("register")}
              >
                Register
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
                  Continue with Google
                </Button>
                <p className="text-xs text-center text-muted-foreground">or</p>
                <Input
                  type="email"
                  placeholder="Email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <Input
                  type="password"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                {err && <p className="text-sm text-destructive">{err}</p>}
                <Button className="w-full" disabled={busy} onClick={login}>
                  {busy ? "…" : "Sign in"}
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
                  Sign up with Google
                </Button>
                <p className="text-xs text-center text-muted-foreground">or</p>
                <Input
                  placeholder="Username"
                  value={regUser}
                  onChange={(e) => setRegUser(e.target.value)}
                />
                <Input
                  type="email"
                  placeholder="Email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                />
                <Input
                  type="password"
                  placeholder="Password (min 6)"
                  value={regPass}
                  onChange={(e) => setRegPass(e.target.value)}
                />
                {regErr && (
                  <p
                    className={`text-sm ${
                      regErr.startsWith("Success") ? "text-primary" : "text-destructive"
                    }`}
                  >
                    {regErr}
                  </p>
                )}
                <Button className="w-full" disabled={busy} onClick={register}>
                  {busy ? "…" : "Create account"}
                </Button>
              </div>
            )}
          </>
        ) : (
          <>
            {tab !== "admin" && (
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-muted-foreground">Signed in as</p>
                  <p className="font-semibold">{profile?.username ?? user.email}</p>
                  <p className="mt-2 text-3xl font-bold text-primary">
                    {profile?.score ?? 0}{" "}
                    <span className="text-sm font-normal text-muted-foreground">points</span>
                  </p>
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
                    Admin panel
                  </Button>
                )}
                <div className="flex gap-2">
                  <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
                    Close
                  </Button>
                  <Button variant="destructive" className="flex-1" onClick={logout}>
                    Sign out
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
                  Recent listings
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
                        Delete
                      </Button>
                    </li>
                  ))}
                </ul>
                <p className="text-xs font-semibold uppercase text-muted-foreground pt-2">
                  Users by score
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
