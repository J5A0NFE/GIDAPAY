"use client"

import { motion } from "framer-motion"
import { Button } from "@/components/ui/button"
import { useAuthContext } from "@/contexts/auth-context"
import { fetchTopUsers } from "@/lib/api/profiles"
import { useEffect, useState } from "react"

export function UserPanel({ onOpenAuth }: { onOpenAuth: () => void }) {
  const { user, profile } = useAuthContext()
  const [top, setTop] = useState<{ username: string; score: number }[]>([])

  useEffect(() => {
    fetchTopUsers(5).then(setTop)
  }, [user, profile?.score])

  return (
    <section className="py-10 border-y border-border bg-muted/20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-center gap-6 flex-wrap">
          {user && profile ? (
            <>
              <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center text-xl font-bold text-primary-foreground">
                {(profile.username || "?")[0].toUpperCase()}
              </div>
              <div className="flex-1 min-w-[200px]">
                <h3 className="font-bold text-lg">{profile.username}</h3>
                <p className="text-sm text-muted-foreground">Community member</p>
              </div>
              <div className="text-center px-6 py-2 rounded-xl bg-primary text-primary-foreground font-bold">
                <span className="block text-2xl leading-none">{profile.score ?? 0}</span>
                <span className="text-[10px] font-normal uppercase tracking-wider opacity-90">
                  points
                </span>
              </div>
              <Button variant="outline" onClick={onOpenAuth}>
                Edit profile
              </Button>
            </>
          ) : (
            <>
              <p className="text-muted-foreground flex-1">
                Sign in to track your listings and earn points.
              </p>
              <Button onClick={onOpenAuth}>Sign in</Button>
            </>
          )}
          <div className="flex flex-wrap gap-2 md:ml-auto">
            {top.map((u, i) => (
              <motion.span
                key={u.username}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.05 }}
                className="text-xs px-3 py-1.5 rounded-full bg-background border border-border font-medium"
              >
                {["🥇", "🥈", "🥉", "4️⃣", "5️⃣"][i]} {u.username} — {u.score}p
              </motion.span>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
