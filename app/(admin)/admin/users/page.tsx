"use client"

import { useEffect, useState, useMemo } from "react"
import Link from "next/link"
import {
  Loader2,
  AlertCircle,
  Search,
  Users,
  ChevronUp,
  ChevronDown,
  Shield,
  ExternalLink,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"

type UserRow = {
  id: string
  full_name: string
  email: string
  city: string | null
  state: string | null
  is_admin: boolean
  created_at: string
  submissions: { count: number }[]
}

type SortKey = "full_name" | "email" | "created_at" | "submissions" | "is_admin"
type SortDir = "asc" | "desc"

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

function SortHeader({
  label,
  sortKey,
  currentKey,
  currentDir,
  onSort,
}: {
  label: string
  sortKey: SortKey
  currentKey: SortKey
  currentDir: SortDir
  onSort: (key: SortKey) => void
}) {
  const active = currentKey === sortKey
  return (
    <th
      className="cursor-pointer select-none px-4 py-3 text-left font-heading text-xs font-medium uppercase tracking-wider text-brand-silver/50 transition-colors hover:text-brand-silver"
      onClick={() => onSort(sortKey)}
    >
      <div className="flex items-center gap-1">
        {label}
        {active ? (
          currentDir === "asc" ? (
            <ChevronUp className="h-3 w-3" />
          ) : (
            <ChevronDown className="h-3 w-3" />
          )
        ) : (
          <div className="h-3 w-3" />
        )}
      </div>
    </th>
  )
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<UserRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [sortKey, setSortKey] = useState<SortKey>("created_at")
  const [sortDir, setSortDir] = useState<SortDir>("desc")

  useEffect(() => {
    async function load() {
      const supabase = createClient()
      const { data, error: fetchErr } = await supabase
        .from("profiles")
        .select("id, full_name, email, city, state, is_admin, created_at, submissions(count)")
        .order("created_at", { ascending: false })

      if (fetchErr) {
        setError(fetchErr.message)
      } else if (data) {
        setUsers(data as unknown as UserRow[])
      }
      setLoading(false)
    }
    load()
  }, [])

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"))
    } else {
      setSortKey(key)
      setSortDir("asc")
    }
  }

  const filtered = useMemo(() => {
    let result = users

    if (search) {
      const q = search.toLowerCase()
      result = result.filter(
        (u) =>
          u.full_name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q)
      )
    }

    result = [...result].sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1
      switch (sortKey) {
        case "full_name":
          return a.full_name.localeCompare(b.full_name) * dir
        case "email":
          return a.email.localeCompare(b.email) * dir
        case "created_at":
          return (new Date(a.created_at).getTime() - new Date(b.created_at).getTime()) * dir
        case "submissions": {
          const ac = a.submissions?.[0]?.count ?? 0
          const bc = b.submissions?.[0]?.count ?? 0
          return (ac - bc) * dir
        }
        case "is_admin":
          return (Number(a.is_admin) - Number(b.is_admin)) * dir
        default:
          return 0
      }
    })

    return result
  }, [users, search, sortKey, sortDir])

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-emerald-teal" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-heading text-2xl font-bold text-brand-white">
          All Users
        </h1>
        <p className="mt-1 font-body text-sm text-brand-silver/60">
          {users.length} registered user{users.length !== 1 ? "s" : ""}
        </p>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-silver/40" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or email…"
          className="w-full rounded-xl border border-white/10 bg-white/[0.06] py-2.5 pl-9 pr-3 font-body text-sm text-brand-white placeholder-brand-silver/40 outline-none transition-all focus:border-brand-emerald-teal focus:ring-1 focus:ring-brand-emerald-teal/30"
        />
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-4">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <p className="font-body text-sm text-red-400">{error}</p>
        </div>
      )}

      {/* Empty */}
      {filtered.length === 0 && !error && (
        <div className="rounded-2xl border border-dashed border-white/10 py-16 text-center">
          <Users className="mx-auto h-10 w-10 text-brand-silver/20" />
          <p className="mt-4 font-heading text-sm font-medium text-brand-silver/60">
            {search ? "No users match your search." : "No users found."}
          </p>
        </div>
      )}

      {/* Table */}
      {filtered.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full min-w-[700px]">
            <thead>
              <tr className="border-b border-white/10 bg-white/[0.04]">
                <SortHeader label="Name" sortKey="full_name" currentKey={sortKey} currentDir={sortDir} onSort={handleSort} />
                <SortHeader label="Email" sortKey="email" currentKey={sortKey} currentDir={sortDir} onSort={handleSort} />
                <th className="px-4 py-3 text-left font-heading text-xs font-medium uppercase tracking-wider text-brand-silver/50">
                  Location
                </th>
                <SortHeader label="Registered" sortKey="created_at" currentKey={sortKey} currentDir={sortDir} onSort={handleSort} />
                <SortHeader label="Submissions" sortKey="submissions" currentKey={sortKey} currentDir={sortDir} onSort={handleSort} />
                <SortHeader label="Admin" sortKey="is_admin" currentKey={sortKey} currentDir={sortDir} onSort={handleSort} />
                <th className="px-4 py-3 text-right font-heading text-xs font-medium uppercase tracking-wider text-brand-silver/50">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filtered.map((u) => (
                <tr
                  key={u.id}
                  className="transition-colors hover:bg-white/[0.03]"
                >
                  <td className="px-4 py-3">
                    <p className="font-body text-sm font-medium text-brand-white">
                      {u.full_name}
                    </p>
                  </td>
                  <td className="px-4 py-3 font-body text-sm text-brand-silver/70">
                    {u.email}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-body text-sm text-brand-silver/70">
                    {u.city && u.state ? `${u.city}, ${u.state}` : "—"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-body text-sm text-brand-silver/70">
                    {formatDate(u.created_at)}
                  </td>
                  <td className="px-4 py-3 text-center font-body text-sm text-brand-silver/70">
                    {u.submissions?.[0]?.count ?? 0}
                  </td>
                  <td className="px-4 py-3">
                    {u.is_admin && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-500/10 px-2 py-0.5 font-body text-xs font-medium text-red-400">
                        <Shield className="h-3 w-3" />
                        Admin
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/admin/users/${u.id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.06] px-3 py-1.5 font-body text-xs text-brand-silver transition-all hover:border-white/20 hover:bg-white/[0.1] hover:text-brand-white"
                    >
                      View
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Count */}
      {filtered.length > 0 && search && filtered.length !== users.length && (
        <p className="text-center font-body text-xs text-brand-silver/40">
          Showing {filtered.length} of {users.length} users
        </p>
      )}
    </div>
  )
}
