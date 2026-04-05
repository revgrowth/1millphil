"use client"

import { useEffect, useState, useCallback } from "react"
import Link from "next/link"
import {
  Loader2,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  Flag,
  Trophy,
  XCircle,
  Play,
  PlusCircle,
  FileVideo,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import type { Submission, SubmissionStatus } from "@/types/database"

const PAGE_SIZE = 10

// ---------------------------------------------------------------------------
// Status config (matches detail page)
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
    label: "Ready for Review",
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
// Relative time
// ---------------------------------------------------------------------------

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const seconds = Math.floor(diff / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)

  if (days > 30) {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    })
  }
  if (days > 0) return `${days} day${days > 1 ? "s" : ""} ago`
  if (hours > 0) return `${hours} hour${hours > 1 ? "s" : ""} ago`
  if (minutes > 0) return `${minutes} min ago`
  return "Just now"
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function SubmissionsListPage() {
  const [submissions, setSubmissions] = useState<Submission[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [error, setError] = useState("")

  const loadSubmissions = useCallback(
    async (offset: number, append: boolean) => {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const from = offset
      const to = offset + PAGE_SIZE - 1

      const { data, error: fetchError } = await supabase
        .from("submissions")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .range(from, to)

      if (fetchError) {
        setError(fetchError.message)
      } else if (data) {
        setSubmissions((prev) => (append ? [...prev, ...data] : data))
        setHasMore(data.length === PAGE_SIZE)
      }

      setLoading(false)
      setLoadingMore(false)
    },
    []
  )

  useEffect(() => {
    loadSubmissions(0, false)
  }, [loadSubmissions])

  const handleLoadMore = () => {
    setLoadingMore(true)
    loadSubmissions(submissions.length, true)
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-emerald-teal" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="font-heading text-2xl font-bold text-brand-white">
          My Submissions
        </h1>
        <Link
          href="/dashboard/submit"
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-emerald-teal to-brand-soft-aqua px-4 py-2.5 font-heading text-sm font-semibold text-brand-charcoal shadow-lg shadow-brand-emerald-teal/20 transition-all hover:shadow-brand-emerald-teal/40"
        >
          <PlusCircle className="h-4 w-4" />
          New Submission
        </Link>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-4">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <p className="font-body text-sm text-red-400">{error}</p>
        </div>
      )}

      {/* Empty State */}
      {submissions.length === 0 && !error && (
        <div className="rounded-2xl border border-dashed border-white/10 py-20 text-center">
          <FileVideo className="mx-auto h-12 w-12 text-brand-silver/20" />
          <h2 className="mt-5 font-heading text-lg font-semibold text-brand-silver/60">
            No submissions yet
          </h2>
          <p className="mt-2 font-body text-sm text-brand-silver/40">
            Submit your first idea and tell us what you&apos;d do with
            $1&nbsp;million to help the world.
          </p>
          <Link
            href="/dashboard/submit"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-emerald-teal to-brand-soft-aqua px-6 py-3 font-heading text-sm font-semibold text-brand-charcoal shadow-lg shadow-brand-emerald-teal/20 transition-all hover:shadow-brand-emerald-teal/40"
          >
            <PlusCircle className="h-4 w-4" />
            Submit Your Idea
          </Link>
        </div>
      )}

      {/* Submissions List */}
      {submissions.length > 0 && (
        <div className="space-y-3">
          {submissions.map((sub) => (
            <Link
              key={sub.id}
              href={`/dashboard/submissions/${sub.id}`}
              className="group flex gap-4 rounded-xl border border-white/10 bg-white/[0.04] p-4 transition-all hover:border-white/20 hover:bg-white/[0.06]"
            >
              {/* Video thumbnail placeholder */}
              <div className="flex h-20 w-28 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] transition-colors group-hover:bg-white/[0.1]">
                <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-brand-silver/30 transition-colors group-hover:border-brand-emerald-teal/50">
                  <Play className="h-4 w-4 text-brand-silver/40 transition-colors group-hover:text-brand-emerald-teal" />
                </div>
              </div>

              {/* Content */}
              <div className="flex min-w-0 flex-1 flex-col justify-between">
                <div>
                  {/* Summary preview */}
                  <p className="truncate font-body text-sm font-medium text-brand-white group-hover:text-brand-emerald-teal">
                    {sub.ai_summary
                      ? sub.ai_summary.length > 120
                        ? sub.ai_summary.slice(0, 120) + "…"
                        : sub.ai_summary
                      : "Submission processing…"}
                  </p>

                  {/* Date + duration */}
                  <p className="mt-1 font-body text-xs text-brand-silver/50">
                    {timeAgo(sub.created_at)}
                    {sub.video_duration_seconds != null && (
                      <>
                        {" · "}
                        {Math.floor(sub.video_duration_seconds / 60)}:
                        {String(sub.video_duration_seconds % 60).padStart(2, "0")}
                      </>
                    )}
                  </p>
                </div>

                {/* Status badge */}
                <div className="mt-2">
                  <StatusBadge status={sub.status} />
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Load More */}
      {hasMore && (
        <div className="pt-2 text-center">
          <button
            onClick={handleLoadMore}
            disabled={loadingMore}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-6 py-2.5 font-body text-sm text-brand-silver transition-all hover:border-white/20 hover:bg-white/[0.1] hover:text-brand-white disabled:opacity-50"
          >
            {loadingMore ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : null}
            {loadingMore ? "Loading…" : "Load More"}
          </button>
        </div>
      )}
    </div>
  )
}
