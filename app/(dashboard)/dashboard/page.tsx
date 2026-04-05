"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  Loader2,
  PlusCircle,
  FileText,
  Clock,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Timer,
  Sparkles,
  Flag,
  Trophy,
  XCircle,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import type { Submission, SubmissionStatus } from "@/types/database"

const STATUS_CONFIG: Record<
  SubmissionStatus,
  { label: string; color: string; bg: string; icon: React.ElementType }
> = {
  processing: {
    label: "Processing",
    color: "text-blue-400",
    bg: "bg-blue-400/10 border-blue-400/20",
    icon: Loader2,
  },
  transcribing: {
    label: "Transcribing",
    color: "text-blue-400",
    bg: "bg-blue-400/10 border-blue-400/20",
    icon: Loader2,
  },
  summarizing: {
    label: "Summarizing",
    color: "text-purple-400",
    bg: "bg-purple-400/10 border-purple-400/20",
    icon: Sparkles,
  },
  ready: {
    label: "Ready for Review",
    color: "text-brand-emerald-teal",
    bg: "bg-brand-emerald-teal/10 border-brand-emerald-teal/20",
    icon: CheckCircle2,
  },
  reviewed: {
    label: "Reviewed",
    color: "text-brand-soft-aqua",
    bg: "bg-brand-soft-aqua/10 border-brand-soft-aqua/20",
    icon: CheckCircle2,
  },
  flagged: {
    label: "Flagged",
    color: "text-amber-400",
    bg: "bg-amber-400/10 border-amber-400/20",
    icon: Flag,
  },
  awarded: {
    label: "Awarded",
    color: "text-yellow-400",
    bg: "bg-yellow-400/10 border-yellow-400/20",
    icon: Trophy,
  },
  error: {
    label: "Error",
    color: "text-red-400",
    bg: "bg-red-400/10 border-red-400/20",
    icon: XCircle,
  },
}

function StatusBadge({ status }: { status: SubmissionStatus }) {
  const config = STATUS_CONFIG[status]
  const Icon = config.icon
  const spinning = status === "processing" || status === "transcribing"

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-body text-xs font-medium ${config.bg} ${config.color}`}
    >
      <Icon className={`h-3 w-3 ${spinning ? "animate-spin" : ""}`} />
      {config.label}
    </span>
  )
}

function CooldownTimer({ nextSubmitAt }: { nextSubmitAt: Date }) {
  const [now, setNow] = useState(new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(timer)
  }, [])

  const diff = nextSubmitAt.getTime() - now.getTime()
  if (diff <= 0) return null

  const days = Math.floor(diff / 86_400_000)
  const hours = Math.floor((diff % 86_400_000) / 3_600_000)

  return (
    <div className="flex items-center gap-3 rounded-xl border border-amber-400/20 bg-amber-400/5 px-4 py-3">
      <Timer className="h-5 w-5 shrink-0 text-amber-400" />
      <p className="font-body text-sm text-amber-300">
        You can submit again in{" "}
        <span className="font-semibold">
          {days > 0 && `${days}d `}
          {hours}h
        </span>
      </p>
    </div>
  )
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

export default function DashboardPage() {
  const [firstName, setFirstName] = useState("")
  const [submissions, setSubmissions] = useState<Submission[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    async function load() {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) return

      const [profileRes, subsRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("full_name")
          .eq("id", user.id)
          .single(),
        supabase
          .from("submissions")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false }),
      ])

      if (profileRes.data) {
        setFirstName(profileRes.data.full_name.split(" ")[0])
      }

      if (subsRes.error) {
        setError(subsRes.error.message)
      } else {
        setSubmissions(subsRes.data ?? [])
      }

      setLoading(false)
    }

    load()
  }, [])

  // Cooldown: 7 days from the most recent submission
  const latestSubmission = submissions[0] ?? null
  const nextSubmitAt = latestSubmission
    ? new Date(
        new Date(latestSubmission.created_at).getTime() + 7 * 86_400_000
      )
    : null
  const canSubmit = !nextSubmitAt || nextSubmitAt.getTime() <= Date.now()

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-emerald-teal" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      {/* Welcome */}
      <div>
        <h1 className="font-heading text-2xl font-bold text-brand-white">
          Welcome back{firstName ? `, ${firstName}` : ""}
        </h1>
        <p className="mt-1 font-body text-sm text-brand-silver/70">
          Here&apos;s an overview of your activity.
        </p>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-4">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <p className="font-body text-sm text-red-400">{error}</p>
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid gap-4 sm:grid-cols-2">
        {/* Total Submissions */}
        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-emerald-teal/10">
              <FileText className="h-5 w-5 text-brand-emerald-teal" />
            </div>
            <div>
              <p className="font-body text-xs text-brand-silver/60">
                Total Submissions
              </p>
              <p className="font-heading text-2xl font-bold text-brand-white">
                {submissions.length}
              </p>
            </div>
          </div>
        </div>

        {/* Latest Status */}
        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-deep-blue/20">
              <Clock className="h-5 w-5 text-brand-deep-blue" />
            </div>
            <div>
              <p className="font-body text-xs text-brand-silver/60">
                Latest Status
              </p>
              {latestSubmission ? (
                <div className="mt-0.5">
                  <StatusBadge status={latestSubmission.status} />
                </div>
              ) : (
                <p className="font-body text-sm text-brand-silver/40">
                  No submissions yet
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Cooldown Warning */}
      {nextSubmitAt && !canSubmit && (
        <CooldownTimer nextSubmitAt={nextSubmitAt} />
      )}

      {/* CTA */}
      <Link
        href={canSubmit ? "/dashboard/submit" : "#"}
        className={`group flex w-full items-center justify-center gap-2 rounded-xl px-6 py-4 font-heading text-sm font-semibold shadow-lg transition-all sm:w-auto sm:inline-flex ${
          canSubmit
            ? "bg-gradient-to-r from-brand-emerald-teal to-brand-soft-aqua text-brand-charcoal shadow-brand-emerald-teal/20 hover:shadow-brand-emerald-teal/40"
            : "cursor-not-allowed bg-white/10 text-brand-silver/50 shadow-none"
        }`}
        onClick={(e) => {
          if (!canSubmit) e.preventDefault()
        }}
      >
        <PlusCircle className="h-4 w-4" />
        Submit Your Idea
        {canSubmit && (
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        )}
      </Link>

      {/* Recent Submissions */}
      {submissions.length > 0 && (
        <div>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-heading text-lg font-semibold text-brand-white">
              Recent Submissions
            </h2>
            {submissions.length > 3 && (
              <Link
                href="/dashboard/submissions"
                className="font-body text-sm text-brand-emerald-teal transition-colors hover:text-brand-soft-aqua"
              >
                View all
              </Link>
            )}
          </div>

          <div className="space-y-3">
            {submissions.slice(0, 3).map((sub) => (
              <div
                key={sub.id}
                className="rounded-xl border border-white/10 bg-white/[0.04] p-4 transition-colors hover:bg-white/[0.06]"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-body text-sm font-medium text-brand-white">
                      {sub.ai_summary
                        ? sub.ai_summary.slice(0, 80) +
                          (sub.ai_summary.length > 80 ? "…" : "")
                        : "Submission processing…"}
                    </p>
                    <p className="mt-1 font-body text-xs text-brand-silver/50">
                      {formatDate(sub.created_at)}
                      {sub.video_duration_seconds &&
                        ` · ${Math.floor(sub.video_duration_seconds / 60)}:${String(sub.video_duration_seconds % 60).padStart(2, "0")}`}
                    </p>
                  </div>
                  <StatusBadge status={sub.status} />
                </div>

                {/* Themes */}
                {sub.ai_themes && sub.ai_themes.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {sub.ai_themes.slice(0, 4).map((theme) => (
                      <span
                        key={theme}
                        className="rounded-md bg-white/[0.06] px-2 py-0.5 font-body text-[11px] text-brand-silver/70"
                      >
                        {theme}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Empty state */}
      {submissions.length === 0 && (
        <div className="rounded-xl border border-dashed border-white/10 py-16 text-center">
          <FileText className="mx-auto h-10 w-10 text-brand-silver/30" />
          <p className="mt-4 font-heading text-sm font-medium text-brand-silver/60">
            No submissions yet
          </p>
          <p className="mt-1 font-body text-xs text-brand-silver/40">
            Submit your first idea to get started.
          </p>
        </div>
      )}
    </div>
  )
}
