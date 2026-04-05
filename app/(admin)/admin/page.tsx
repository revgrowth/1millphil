"use client"

import { useEffect, useState, useCallback, useRef } from "react"
import Link from "next/link"
import {
  Loader2,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  Flag,
  Trophy,
  XCircle,
  Search,
  Filter,
  Inbox,
  ExternalLink,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import type { SubmissionStatus } from "@/types/database"

const PAGE_SIZE = 20

// ---------------------------------------------------------------------------
// Status config
// ---------------------------------------------------------------------------

const STATUS_CONFIG: Record<
  SubmissionStatus,
  { label: string; color: string; bg: string; icon: React.ElementType; spinning: boolean }
> = {
  processing: {
    label: "Processing",
    color: "text-brand-silver",
    bg: "bg-brand-silver/10 border-brand-silver/20",
    icon: Loader2,
    spinning: true,
  },
  transcribing: {
    label: "Transcribing",
    color: "text-blue-400",
    bg: "bg-blue-400/10 border-blue-400/20",
    icon: Loader2,
    spinning: true,
  },
  summarizing: {
    label: "Summarizing",
    color: "text-brand-emerald-teal",
    bg: "bg-brand-emerald-teal/10 border-brand-emerald-teal/20",
    icon: Sparkles,
    spinning: true,
  },
  ready: {
    label: "Ready",
    color: "text-green-400",
    bg: "bg-green-400/10 border-green-400/20",
    icon: CheckCircle2,
    spinning: false,
  },
  reviewed: {
    label: "Reviewed",
    color: "text-blue-400",
    bg: "bg-blue-400/10 border-blue-400/20",
    icon: CheckCircle2,
    spinning: false,
  },
  flagged: {
    label: "Flagged",
    color: "text-amber-400",
    bg: "bg-amber-400/10 border-amber-400/20",
    icon: Flag,
    spinning: false,
  },
  awarded: {
    label: "Awarded",
    color: "text-yellow-400",
    bg: "bg-yellow-400/10 border-yellow-400/20",
    icon: Trophy,
    spinning: false,
  },
  error: {
    label: "Error",
    color: "text-red-400",
    bg: "bg-red-400/10 border-red-400/20",
    icon: XCircle,
    spinning: false,
  },
}

const FILTER_STATUSES: { value: string; label: string }[] = [
  { value: "all", label: "All Statuses" },
  { value: "processing", label: "Processing" },
  { value: "transcribing", label: "Transcribing" },
  { value: "summarizing", label: "Summarizing" },
  { value: "ready", label: "Ready" },
  { value: "reviewed", label: "Reviewed" },
  { value: "flagged", label: "Flagged" },
  { value: "awarded", label: "Awarded" },
  { value: "error", label: "Error" },
]

function StatusBadge({ status }: { status: SubmissionStatus }) {
  const config = STATUS_CONFIG[status]
  const Icon = config.icon
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-body text-xs font-medium ${config.bg} ${config.color}`}
    >
      <Icon className={`h-3 w-3 ${config.spinning ? "animate-spin" : ""}`} />
      {config.label}
    </span>
  )
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type SubmissionWithProfile = {
  id: string
  user_id: string
  video_path: string
  video_duration_seconds: number | null
  transcript: string | null
  ai_summary: string | null
  ai_themes: string[] | null
  ai_feasibility: string | null
  status: SubmissionStatus
  error_message: string | null
  reviewed_by: string | null
  review_notes: string | null
  created_at: string
  updated_at: string
  profiles: { full_name: string; email: string } | null
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })
}

function formatDuration(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${String(s).padStart(2, "0")}`
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function AdminQueuePage() {
  const [submissions, setSubmissions] = useState<SubmissionWithProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [error, setError] = useState("")

  // Filters
  const [filterStatus, setFilterStatus] = useState("ready")
  const [search, setSearch] = useState("")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")

  const channelRef = useRef<ReturnType<
    ReturnType<typeof createClient>["channel"]
  > | null>(null)

  const fetchSubmissions = useCallback(
    async (offset: number, append: boolean) => {
      const supabase = createClient()
      const from = offset
      const to = offset + PAGE_SIZE - 1

      let query = supabase
        .from("submissions")
        .select("*, profiles!user_id(full_name, email)")
        .order("created_at", { ascending: false })
        .range(from, to)

      if (filterStatus !== "all") {
        query = query.eq("status", filterStatus as SubmissionStatus)
      }

      if (dateFrom) {
        query = query.gte("created_at", new Date(dateFrom).toISOString())
      }

      if (dateTo) {
        // Include the entire "to" day
        const end = new Date(dateTo)
        end.setDate(end.getDate() + 1)
        query = query.lt("created_at", end.toISOString())
      }

      const { data, error: fetchError } = await query

      if (fetchError) {
        setError(fetchError.message)
      } else if (data) {
        const typed = data as unknown as SubmissionWithProfile[]
        setSubmissions((prev) => (append ? [...prev, ...typed] : typed))
        setHasMore(data.length === PAGE_SIZE)
      }

      setLoading(false)
      setLoadingMore(false)
    },
    [filterStatus, dateFrom, dateTo]
  )

  // Reload when filters change
  useEffect(() => {
    setLoading(true)
    setSubmissions([])
    fetchSubmissions(0, false)
  }, [fetchSubmissions])

  // Real-time subscription
  useEffect(() => {
    const supabase = createClient()

    // Clean up previous channel
    if (channelRef.current) {
      supabase.removeChannel(channelRef.current)
    }

    const channel = supabase
      .channel("admin-submissions")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "submissions",
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            // Refetch to get the joined profile data
            fetchSubmissions(0, false)
          } else if (payload.eventType === "UPDATE") {
            const updated = payload.new as SubmissionWithProfile
            setSubmissions((prev) =>
              prev.map((s) =>
                s.id === updated.id ? { ...s, ...updated } : s
              )
            )
          }
        }
      )
      .subscribe()

    channelRef.current = channel

    return () => {
      supabase.removeChannel(channel)
    }
  }, [fetchSubmissions])

  const handleLoadMore = () => {
    setLoadingMore(true)
    fetchSubmissions(submissions.length, true)
  }

  // Client-side search filter
  const filtered = search
    ? submissions.filter((s) => {
        const q = search.toLowerCase()
        const name = s.profiles?.full_name?.toLowerCase() ?? ""
        const email = s.profiles?.email?.toLowerCase() ?? ""
        const summary = s.ai_summary?.toLowerCase() ?? ""
        return name.includes(q) || email.includes(q) || summary.includes(q)
      })
    : submissions

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-heading text-2xl font-bold text-brand-white">
          Submission Queue
        </h1>
        <p className="mt-1 font-body text-sm text-brand-silver/60">
          Review and manage user submissions.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-4">
        <div className="flex items-center gap-2 text-brand-silver/50">
          <Filter className="h-4 w-4" />
          <span className="font-body text-xs font-medium uppercase tracking-wider">
            Filters
          </span>
        </div>

        {/* Status dropdown */}
        <div className="min-w-[140px]">
          <label className="mb-1 block font-body text-xs text-brand-silver/50">
            Status
          </label>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="w-full appearance-none rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2 font-body text-sm text-brand-white outline-none transition-all focus:border-brand-emerald-teal focus:ring-1 focus:ring-brand-emerald-teal/30 bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2012%2012%22%3E%3Cpath%20fill%3D%22%23D2D4D6%22%20d%3D%22M6%208L1%203h10z%22%2F%3E%3C%2Fsvg%3E')] bg-[length:12px] bg-[right_10px_center] bg-no-repeat pr-8"
          >
            {FILTER_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        {/* Date from */}
        <div>
          <label className="mb-1 block font-body text-xs text-brand-silver/50">
            From
          </label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2 font-body text-sm text-brand-white outline-none transition-all focus:border-brand-emerald-teal focus:ring-1 focus:ring-brand-emerald-teal/30 [color-scheme:dark]"
          />
        </div>

        {/* Date to */}
        <div>
          <label className="mb-1 block font-body text-xs text-brand-silver/50">
            To
          </label>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2 font-body text-sm text-brand-white outline-none transition-all focus:border-brand-emerald-teal focus:ring-1 focus:ring-brand-emerald-teal/30 [color-scheme:dark]"
          />
        </div>

        {/* Search */}
        <div className="flex-1 min-w-[200px]">
          <label className="mb-1 block font-body text-xs text-brand-silver/50">
            Search
          </label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-silver/40" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, or summary…"
              className="w-full rounded-lg border border-white/10 bg-white/[0.06] py-2 pl-9 pr-3 font-body text-sm text-brand-white placeholder-brand-silver/40 outline-none transition-all focus:border-brand-emerald-teal focus:ring-1 focus:ring-brand-emerald-teal/30"
            />
          </div>
        </div>

        {/* Clear filters */}
        {(filterStatus !== "ready" || dateFrom || dateTo || search) && (
          <button
            onClick={() => {
              setFilterStatus("ready")
              setDateFrom("")
              setDateTo("")
              setSearch("")
            }}
            className="rounded-lg border border-white/10 px-3 py-2 font-body text-xs text-brand-silver transition-all hover:bg-white/[0.06]"
          >
            Clear
          </button>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-4">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <p className="font-body text-sm text-red-400">{error}</p>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-brand-emerald-teal" />
        </div>
      )}

      {/* Empty */}
      {!loading && filtered.length === 0 && (
        <div className="rounded-2xl border border-dashed border-white/10 py-16 text-center">
          <Inbox className="mx-auto h-10 w-10 text-brand-silver/20" />
          <p className="mt-4 font-heading text-sm font-medium text-brand-silver/60">
            {search
              ? "No submissions match your search."
              : "No submissions in this queue."}
          </p>
        </div>
      )}

      {/* Table */}
      {!loading && filtered.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full min-w-[700px]">
            <thead>
              <tr className="border-b border-white/10 bg-white/[0.04]">
                <th className="px-4 py-3 text-left font-heading text-xs font-medium uppercase tracking-wider text-brand-silver/50">
                  User
                </th>
                <th className="px-4 py-3 text-left font-heading text-xs font-medium uppercase tracking-wider text-brand-silver/50">
                  Submitted
                </th>
                <th className="px-4 py-3 text-left font-heading text-xs font-medium uppercase tracking-wider text-brand-silver/50">
                  Duration
                </th>
                <th className="px-4 py-3 text-left font-heading text-xs font-medium uppercase tracking-wider text-brand-silver/50">
                  AI Summary
                </th>
                <th className="px-4 py-3 text-left font-heading text-xs font-medium uppercase tracking-wider text-brand-silver/50">
                  Status
                </th>
                <th className="px-4 py-3 text-right font-heading text-xs font-medium uppercase tracking-wider text-brand-silver/50">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filtered.map((sub) => (
                <tr
                  key={sub.id}
                  className="transition-colors hover:bg-white/[0.03]"
                >
                  {/* User */}
                  <td className="px-4 py-3">
                    <div>
                      <p className="font-body text-sm font-medium text-brand-white">
                        {sub.profiles?.full_name ?? "Unknown"}
                      </p>
                      <p className="font-body text-xs text-brand-silver/50">
                        {sub.profiles?.email ?? ""}
                      </p>
                    </div>
                  </td>

                  {/* Date */}
                  <td className="whitespace-nowrap px-4 py-3 font-body text-sm text-brand-silver/70">
                    {formatDate(sub.created_at)}
                  </td>

                  {/* Duration */}
                  <td className="whitespace-nowrap px-4 py-3 font-body text-sm text-brand-silver/70">
                    {sub.video_duration_seconds
                      ? formatDuration(sub.video_duration_seconds)
                      : "—"}
                  </td>

                  {/* Summary */}
                  <td className="max-w-[280px] px-4 py-3">
                    <p className="truncate font-body text-sm text-brand-silver/70">
                      {sub.ai_summary
                        ? sub.ai_summary.length > 150
                          ? sub.ai_summary.slice(0, 150) + "…"
                          : sub.ai_summary
                        : "—"}
                    </p>
                  </td>

                  {/* Status */}
                  <td className="px-4 py-3">
                    <StatusBadge status={sub.status} />
                  </td>

                  {/* View */}
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/admin/submissions/${sub.id}`}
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

      {/* Load More */}
      {!loading && hasMore && !search && (
        <div className="pt-2 text-center">
          <button
            onClick={handleLoadMore}
            disabled={loadingMore}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-6 py-2.5 font-body text-sm text-brand-silver transition-all hover:border-white/20 hover:bg-white/[0.1] hover:text-brand-white disabled:opacity-50"
          >
            {loadingMore && <Loader2 className="h-4 w-4 animate-spin" />}
            {loadingMore ? "Loading…" : "Load More"}
          </button>
        </div>
      )}

      {/* Count */}
      {!loading && filtered.length > 0 && (
        <p className="text-center font-body text-xs text-brand-silver/40">
          Showing {filtered.length} submission{filtered.length !== 1 ? "s" : ""}
          {search && submissions.length !== filtered.length && (
            <> (filtered from {submissions.length})</>
          )}
        </p>
      )}
    </div>
  )
}
