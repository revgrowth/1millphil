"use client"

import { useEffect, useState, useRef, useCallback } from "react"
import { useParams, useRouter } from "next/navigation"
import Link from "next/link"
import {
  Loader2,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  Flag,
  Trophy,
  XCircle,
  Copy,
  Check,
  ArrowLeft,
  Calendar,
  Clock,
  Info,
  Lightbulb,
  FileText,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import type { Submission, SubmissionStatus } from "@/types/database"

// ---------------------------------------------------------------------------
// Status configuration
// ---------------------------------------------------------------------------

const STATUS_CONFIG: Record<
  SubmissionStatus,
  {
    label: string
    color: string
    bg: string
    icon: React.ElementType
    animate: "pulse" | "sparkle" | "none"
  }
> = {
  processing: {
    label: "Processing",
    color: "text-brand-silver",
    bg: "bg-brand-silver/10 border-brand-silver/20",
    icon: Loader2,
    animate: "pulse",
  },
  transcribing: {
    label: "Transcribing Audio",
    color: "text-blue-400",
    bg: "bg-blue-400/10 border-blue-400/20",
    icon: Loader2,
    animate: "pulse",
  },
  summarizing: {
    label: "Generating AI Summary",
    color: "text-brand-emerald-teal",
    bg: "bg-brand-emerald-teal/10 border-brand-emerald-teal/20",
    icon: Sparkles,
    animate: "pulse",
  },
  ready: {
    label: "Ready for Review",
    color: "text-green-400",
    bg: "bg-green-400/10 border-green-400/20",
    icon: CheckCircle2,
    animate: "none",
  },
  reviewed: {
    label: "Reviewed",
    color: "text-blue-400",
    bg: "bg-blue-400/10 border-blue-400/20",
    icon: CheckCircle2,
    animate: "none",
  },
  flagged: {
    label: "Flagged for Follow-up",
    color: "text-amber-400",
    bg: "bg-amber-400/10 border-amber-400/20",
    icon: Flag,
    animate: "none",
  },
  awarded: {
    label: "Awarded",
    color: "text-yellow-400",
    bg: "bg-yellow-400/10 border-yellow-400/20",
    icon: Trophy,
    animate: "sparkle",
  },
  error: {
    label: "Error",
    color: "text-red-400",
    bg: "bg-red-400/10 border-red-400/20",
    icon: XCircle,
    animate: "none",
  },
}

// ---------------------------------------------------------------------------
// Status Badge
// ---------------------------------------------------------------------------

function StatusBanner({ status, errorMessage }: { status: SubmissionStatus; errorMessage?: string | null }) {
  const config = STATUS_CONFIG[status]
  const Icon = config.icon
  const isPulsing = config.animate === "pulse"
  const isSparkle = config.animate === "sparkle"

  return (
    <div className={`rounded-xl border p-4 ${config.bg}`}>
      <div className="flex items-center gap-3">
        <div className="relative">
          {isPulsing && (
            <span
              className={`absolute inset-0 rounded-full ${config.bg} animate-ping opacity-40`}
            />
          )}
          <Icon
            className={`relative h-5 w-5 ${config.color} ${
              isPulsing ? "animate-spin" : ""
            } ${isSparkle ? "animate-bounce" : ""}`}
          />
        </div>
        <div>
          <p className={`font-heading text-sm font-semibold ${config.color}`}>
            {config.label}
          </p>
          {isPulsing && (
            <p className="mt-0.5 font-body text-xs text-brand-silver/50">
              This may take a few minutes. The page updates automatically.
            </p>
          )}
          {status === "error" && errorMessage && (
            <p className="mt-1 font-body text-sm text-red-400/80">
              {errorMessage}
            </p>
          )}
        </div>
        {isSparkle && (
          <div className="ml-auto flex gap-1">
            {[...Array(3)].map((_, i) => (
              <Sparkles
                key={i}
                className="h-4 w-4 text-yellow-400"
                style={{
                  animation: `float ${1.5 + i * 0.3}s ease-in-out infinite`,
                  animationDelay: `${i * 0.2}s`,
                }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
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
// Video Player
// ---------------------------------------------------------------------------

function VideoPlayer({ videoPath }: { videoPath: string }) {
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    async function getUrl() {
      const supabase = createClient()
      const { data, error: urlError } = await supabase.storage
        .from("videos")
        .createSignedUrl(videoPath, 900)

      if (urlError || !data?.signedUrl) {
        setError(true)
      } else {
        setUrl(data.signedUrl)
      }
    }
    getUrl()
  }, [videoPath])

  if (error) {
    return (
      <div className="flex items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] py-16">
        <div className="text-center">
          <AlertCircle className="mx-auto h-8 w-8 text-brand-silver/30" />
          <p className="mt-2 font-body text-sm text-brand-silver/50">
            Unable to load video preview.
          </p>
        </div>
      </div>
    )
  }

  if (!url) {
    return (
      <div className="flex items-center justify-center rounded-xl border border-white/10 bg-black py-20">
        <Loader2 className="h-8 w-8 animate-spin text-brand-silver/40" />
      </div>
    )
  }

  return (
    <video
      src={url}
      controls
      playsInline
      className="w-full rounded-xl border border-white/10 bg-black"
    >
      Your browser does not support the video element.
    </video>
  )
}

// ---------------------------------------------------------------------------
// Copy Button
// ---------------------------------------------------------------------------

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Fallback for older browsers
      const textarea = document.createElement("textarea")
      textarea.value = text
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand("copy")
      document.body.removeChild(textarea)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <button
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.06] px-3 py-1.5 font-body text-xs text-brand-silver transition-all hover:bg-white/[0.1]"
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 text-brand-emerald-teal" />
          Copied
        </>
      ) : (
        <>
          <Copy className="h-3 w-3" />
          Copy Transcript
        </>
      )}
    </button>
  )
}

// ---------------------------------------------------------------------------
// Theme tag colors (deterministic based on string hash)
// ---------------------------------------------------------------------------

const TAG_COLORS = [
  "bg-brand-emerald-teal/15 text-brand-emerald-teal border-brand-emerald-teal/20",
  "bg-blue-400/15 text-blue-400 border-blue-400/20",
  "bg-purple-400/15 text-purple-400 border-purple-400/20",
  "bg-amber-400/15 text-amber-400 border-amber-400/20",
  "bg-pink-400/15 text-pink-400 border-pink-400/20",
  "bg-cyan-400/15 text-cyan-400 border-cyan-400/20",
]

function themeColor(theme: string) {
  let hash = 0
  for (let i = 0; i < theme.length; i++) {
    hash = theme.charCodeAt(i) + ((hash << 5) - hash)
  }
  return TAG_COLORS[Math.abs(hash) % TAG_COLORS.length]
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function SubmissionDetailPage() {
  const params = useParams()
  const router = useRouter()
  const submissionId = params.id as string

  const [submission, setSubmission] = useState<Submission | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const channelRef = useRef<ReturnType<ReturnType<typeof createClient>["channel"]> | null>(null)

  const loadSubmission = useCallback(async () => {
    const supabase = createClient()
    const { data, error: fetchError } = await supabase
      .from("submissions")
      .select("*")
      .eq("id", submissionId)
      .single()

    if (fetchError) {
      setError(
        fetchError.code === "PGRST116"
          ? "Submission not found."
          : fetchError.message
      )
    } else {
      setSubmission(data)
    }
    setLoading(false)
  }, [submissionId])

  // Initial load
  useEffect(() => {
    loadSubmission()
  }, [loadSubmission])

  // Real-time subscription
  useEffect(() => {
    const supabase = createClient()

    const channel = supabase
      .channel(`submission-${submissionId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "submissions",
          filter: `id=eq.${submissionId}`,
        },
        (payload) => {
          setSubmission((prev) =>
            prev ? { ...prev, ...(payload.new as Partial<Submission>) } : prev
          )
        }
      )
      .subscribe()

    channelRef.current = channel

    return () => {
      supabase.removeChannel(channel)
    }
  }, [submissionId])

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-emerald-teal" />
      </div>
    )
  }

  if (error || !submission) {
    return (
      <div className="mx-auto max-w-2xl">
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-8 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-red-400/60" />
          <p className="mt-4 font-heading text-sm font-medium text-brand-silver/60">
            {error || "Submission not found."}
          </p>
          <Link
            href="/dashboard/submissions"
            className="mt-4 inline-flex items-center gap-2 font-body text-sm text-brand-emerald-teal transition-colors hover:text-brand-soft-aqua"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to submissions
          </Link>
        </div>
      </div>
    )
  }

  const hasTranscript = !!submission.transcript
  const hasSummary = !!submission.ai_summary

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Back link */}
      <Link
        href="/dashboard/submissions"
        className="inline-flex items-center gap-2 font-body text-sm text-brand-silver/60 transition-colors hover:text-brand-silver"
      >
        <ArrowLeft className="h-4 w-4" />
        All Submissions
      </Link>

      {/* Status Banner */}
      <StatusBanner
        status={submission.status}
        errorMessage={submission.error_message}
      />

      {/* Video Player */}
      <div>
        <h2 className="mb-3 font-heading text-lg font-semibold text-brand-white">
          Your Video
        </h2>
        <VideoPlayer videoPath={submission.video_path} />
      </div>

      {/* Metadata */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-4">
          <Calendar className="h-4 w-4 shrink-0 text-brand-silver/50" />
          <div>
            <p className="font-body text-xs text-brand-silver/50">Submitted</p>
            <p className="font-body text-sm text-brand-white">
              {formatDate(submission.created_at)}
            </p>
          </div>
        </div>

        {submission.video_duration_seconds && (
          <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-4">
            <Clock className="h-4 w-4 shrink-0 text-brand-silver/50" />
            <div>
              <p className="font-body text-xs text-brand-silver/50">Duration</p>
              <p className="font-body text-sm text-brand-white">
                {formatDuration(submission.video_duration_seconds)}
              </p>
            </div>
          </div>
        )}

        <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-4">
          <Info className="h-4 w-4 shrink-0 text-brand-silver/50" />
          <div>
            <p className="font-body text-xs text-brand-silver/50">Status</p>
            <p className={`font-body text-sm font-medium ${STATUS_CONFIG[submission.status].color}`}>
              {STATUS_CONFIG[submission.status].label}
            </p>
          </div>
        </div>
      </div>

      {/* AI Summary */}
      {hasSummary && (
        <div>
          <h2 className="mb-3 font-heading text-lg font-semibold text-brand-white">
            AI Summary
          </h2>
          <div className="rounded-xl border-l-4 border-brand-emerald-teal bg-white/[0.04] p-5">
            <p className="font-body text-sm leading-relaxed text-brand-silver">
              {submission.ai_summary}
            </p>
          </div>

          {/* Themes */}
          {submission.ai_themes && submission.ai_themes.length > 0 && (
            <div className="mt-4">
              <h3 className="mb-2 flex items-center gap-2 font-heading text-sm font-medium text-brand-silver">
                <Lightbulb className="h-4 w-4" />
                Key Themes
              </h3>
              <div className="flex flex-wrap gap-2">
                {submission.ai_themes.map((theme) => (
                  <span
                    key={theme}
                    className={`rounded-full border px-3 py-1 font-body text-xs font-medium ${themeColor(theme)}`}
                  >
                    {theme}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Feasibility */}
          {submission.ai_feasibility && (
            <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.04] p-4">
              <h3 className="mb-1 font-heading text-xs font-medium uppercase tracking-wider text-brand-silver/50">
                Feasibility Assessment
              </h3>
              <p className="font-body text-sm text-brand-silver/80">
                {submission.ai_feasibility}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Review Notes (from admin) */}
      {submission.review_notes && (
        <div>
          <h2 className="mb-3 font-heading text-lg font-semibold text-brand-white">
            Reviewer Notes
          </h2>
          <div className="rounded-xl border-l-4 border-brand-deep-blue bg-white/[0.04] p-5">
            <p className="font-body text-sm leading-relaxed text-brand-silver">
              {submission.review_notes}
            </p>
          </div>
        </div>
      )}

      {/* Transcript */}
      {hasTranscript && (
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-heading text-lg font-semibold text-brand-white">
              <FileText className="h-5 w-5" />
              Transcript
            </h2>
            <CopyButton text={submission.transcript!} />
          </div>
          <div className="max-h-96 overflow-y-auto rounded-xl border border-white/10 bg-white/[0.04] p-5">
            <p className="whitespace-pre-wrap font-body text-sm leading-relaxed text-brand-silver/80">
              {submission.transcript}
            </p>
          </div>
        </div>
      )}

      {/* Processing placeholder */}
      {!hasTranscript &&
        !hasSummary &&
        ["processing", "transcribing", "summarizing"].includes(
          submission.status
        ) && (
          <div className="rounded-xl border border-dashed border-white/10 py-12 text-center">
            <Sparkles className="mx-auto h-8 w-8 text-brand-silver/20" />
            <p className="mt-3 font-body text-sm text-brand-silver/40">
              Your submission is being processed.
              <br />
              The transcript and AI summary will appear here automatically.
            </p>
          </div>
        )}
    </div>
  )
}
