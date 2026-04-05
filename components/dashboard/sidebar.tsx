"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  LayoutDashboard,
  List,
  PlusCircle,
  User,
  LogOut,
  Menu,
  X,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import type { Profile } from "@/types/database"

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/submissions", label: "My Submissions", icon: List },
  { href: "/dashboard/submit", label: "Submit New Idea", icon: PlusCircle },
  { href: "/dashboard/profile", label: "Profile Settings", icon: User },
]

export default function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [profile, setProfile] = useState<Pick<Profile, "full_name"> | null>(null)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return
      supabase
        .from("profiles")
        .select("full_name")
        .eq("id", user.id)
        .single()
        .then(({ data }) => {
          if (data) setProfile(data)
        })
    })
  }, [])

  const handleLogout = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push("/login")
  }

  const initial = profile?.full_name?.charAt(0)?.toUpperCase() ?? "?"
  const firstName = profile?.full_name?.split(" ")[0] ?? ""

  const isActive = (href: string) =>
    href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href)

  const navContent = (
    <>
      {/* Brand */}
      <div className="flex h-16 items-center gap-2 border-b border-white/10 px-5">
        <span className="font-accent text-xl italic text-brand-emerald-teal">
          1MillPhil
        </span>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 space-y-1 px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.href)
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 font-body text-sm transition-all ${
                active
                  ? "bg-brand-emerald-teal/10 font-medium text-brand-emerald-teal"
                  : "text-brand-silver hover:bg-white/[0.06] hover:text-brand-white"
              }`}
            >
              <item.icon className="h-[18px] w-[18px] shrink-0" />
              {item.label}
            </Link>
          )
        })}
      </nav>

      {/* Logout + User */}
      <div className="border-t border-white/10 px-3 py-4">
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 font-body text-sm text-brand-silver transition-all hover:bg-white/[0.06] hover:text-brand-white"
        >
          <LogOut className="h-[18px] w-[18px] shrink-0" />
          Logout
        </button>

        {/* User info */}
        <div className="mt-3 flex items-center gap-3 rounded-xl px-3 py-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-emerald-teal text-sm font-bold text-brand-charcoal">
            {initial}
          </div>
          <span className="truncate font-body text-sm text-brand-silver">
            {firstName || "Loading…"}
          </span>
        </div>
      </div>
    </>
  )

  return (
    <>
      {/* Mobile top bar */}
      <div className="flex h-14 items-center justify-between border-b border-white/10 bg-brand-charcoal px-4 lg:hidden">
        <span className="font-accent text-lg italic text-brand-emerald-teal">
          1MillPhil
        </span>
        <button
          onClick={() => setOpen(true)}
          className="rounded-lg p-1.5 text-brand-silver transition-colors hover:bg-white/10 hover:text-brand-white"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Mobile slide-over */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-brand-charcoal transition-transform duration-200 lg:hidden ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <button
          onClick={() => setOpen(false)}
          className="absolute right-3 top-4 rounded-lg p-1 text-brand-silver hover:text-brand-white"
          aria-label="Close menu"
        >
          <X className="h-5 w-5" />
        </button>
        {navContent}
      </aside>

      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-white/10 bg-brand-charcoal lg:flex">
        {navContent}
      </aside>
    </>
  )
}
