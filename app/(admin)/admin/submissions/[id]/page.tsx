"use client"

import { useEffect, useState, useRef, useCallback } from "react"
import { useParams } from "next/navigation"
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
  Lightbulb,
  FileText,
  ChevronDown,
  ChevronUp,
  Save,
  User,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Hash,
  Archive,
  X,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { toast } from "@/components/ui/toast"
import type { Submission, SubmissionStatus, Profile } from "@/types/database"

// ---------------------------------------------------------------------------
// Status config
// ---------------------------------------------------------------------------

const STATUS_CONFIG: Record<
  SubmissionStatus,
  { label: string; color: string; bg: string; icon: React.ElementType; spinning: boolean }
> = {
  processing: { label: "Processing", color: "text-brand-silver", bg: "bg-brand-silver/10 border-brand-silver/20", icon: Loader2, spinning: true },
  transcribing: { label: "Transcribing", color: "text-blue-400", bg: "bg-blue-400/10 border-blue-400/20", icon: Loader2, spinning: true },
  summarizing: { label: "Summarizing", color: "text-brand-emerald-teal", bg: "bg-brand-emerald-teal/10 border-brand-emerald-teal/20", icon: Sparkles, spinning: true },
  ready: { label: "Ready for Review", color: "text-green-400", bg: "bg-green-400/10 border-green-400/20", icon: CheckCircle2, spinning: false },
  reviewed: { label: "Reviewed", color: "text-blue-400", bg: "bg-blue-400/10 border-blue-400/20", icon: CheckCircle2, spinning: false },
  flagged: { label: "Flagged", color: "text-amber-400", bg: "bg-amber-400/10 border-amber-400/20", icon: Flag, spinning: false },
  awarded: { label: "Awarded", color: "text-yellow-400", bg: "bg-yellow-400/10 border-yellow-400/20", icon: Trophy, spinning: false },
  error: { label: "Error", color: "text-red-400", bg: "bg-red-400/10 border-red-400/20", icon: XCircle, spinning: false },
}

const REVIEW_STATUSES: SubmissionStatus[] = ["ready", "reviewed", "flagged", "awarded"]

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
  for (let i = 0; i < theme.length; i++) hash = theme.charCodeAt(i) + ((hash << 5) - hash)
  return TAG_COLORS[Math.abs(hash) % TAG_COLORS.length]
}

function StatusBadge({ status }: { status: SubmissionStatus }) {
  const c = STATUS_CONFIG[status]
  const Icon = c.icon
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-body text-xs font-medium ${c.bg} ${c.color}`}>
      <Icon className={`h-3 w-3 ${c.spinning ? "animate-spin" : ""}`} />
      {c.label}
    </span>
  )
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function VideoPlayer({ videoPath }: { videoPath: string }) {
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    fetch(`/api/video-url?path=${encodeURIComponent(videoPath)}`)
      .then((r) => r.json())
      .then((d) => { if (d.url) setUrl(d.url); else setError(true) })
      .catch(() => setError(true))
  }, [videoPath])

  if (error) return (
    <div className="flex items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] py-16 text-center">
      <div><AlertCircle className="mx-auto h-8 w-8 text-brand-silver/30" /><p className="mt-2 font-body text-sm text-brand-silver/50">Unable to load video.</p></div>
    </div>
  )
  if (!url) return <div className="flex items-center justify-center rounded-xl border border-white/10 bg-black py-20"><Loader2 className="h-8 w-8 animate-spin text-brand-silver/40" /></div>
  return <video src={url} controls playsInline className="w-full rounded-xl border border-white/10 bg-black">Your browser does not support the video element.</video>
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  const handleCopy = async () => {
    await navigator.clipboard.writeText(text).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <button onClick={handleCopy} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.06] px-3 py-1.5 font-body text-xs text-brand-silver transition-all hover:bg-white/[0.1]">
      {copied ? <><Check className="h-3 w-3 text-brand-emerald-teal" />Copied</> : <><Copy className="h-3 w-3" />Copy</>}
    </button>
  )
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type ActivityEntry = {
  id: string
  admin_id: string
  action: string
  notes: string | null
  previous_status: string | null
  new_status: string | null
  created_at: string
  profiles: { full_name: string } | null
}

type SubmitterProfile = Profile & { _submission_count: number }

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function AdminSubmissionDetailPage() {
  const params = useParams()
  const submissionId = params.id as string

  const [submission, setSubmission] = useState<Submission | null>(null)
  const [submitter, setSubmitter] = useState<SubmitterProfile | null>(null)
  const [activities, setActivities] = useState<ActivityEntry[]>([])
  const [adminId, setAdminId] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  // Review form
  const [reviewStatus, setReviewStatus] = useState<SubmissionStatus>("ready")
  const [reviewNotes, setReviewNotes] = useState("")
  const [saving, setSaving] = useState(false)

  // Transcript expand
  const [transcriptOpen, setTranscriptOpen] = useState(false)

  // Confirm modal
  const [confirmAction, setConfirmAction] = useState<"award" | null>(null)

  const channelRef = useRef<ReturnType<ReturnType<typeof createClient>["channel"]> | null>(null)

  // Load everything
  const loadData = useCallback(async () => {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    setAdminId(user.id)

    const { data: sub, error: subErr } = await supabase
      .from("submissions")
      .select("*")
      .eq("id", submissionId)
      .single()

    if (subErr || !sub) {
      setError(subErr?.code === "PGRST116" ? "Submission not found." : subErr?.message ?? "Not found")
      setLoading(false)
      return
    }

    setSubmission(sub)
    setReviewStatus(sub.status)
    setReviewNotes(sub.review_notes ?? "")

    // Fetch submitter profile + submission count
    const [profileRes, countRes, activityRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", sub.user_id).single(),
      supabase.from("submissions").select("id", { count: "exact", head: true }).eq("user_id", sub.user_id),
      supabase.from("submission_activity").select("*, profiles!admin_id(full_name)").eq("submission_id", submissionId).order("created_at", { ascending: false }),
    ])

    if (profileRes.data) {
      setSubmitter({ ...profileRes.data, _submission_count: countRes.count ?? 0 })
    }

    if (activityRes.data) {
      setActivities(activityRes.data as unknown as ActivityEntry[])
    }

    setLoading(false)
  }, [submissionId])

  useEffect(() => { loadData() }, [loadData])

  // Real-time
  useEffect(() => {
    const supabase = createClient()
    const channel = supabase.channel(`admin-sub-${submissionId}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "submissions", filter: `id=eq.${submissionId}` },
        (payload) => { setSubmission((prev) => prev ? { ...prev, ...(payload.new as Partial<Submission>) } : prev) })
      .subscribe()
    channelRef.current = channel
    return () => { supabase.removeChannel(channel) }
  }, [submissionId])

  // Save review
  const handleSaveReview = async () => {
    if (!submission || !adminId) return
    setSaving(true)

    const supabase = createClient()
    const previousStatus = submission.status

    const { error: updateErr } = await supabase
      .from("submissions")
      .update({ status: reviewStatus, review_notes: reviewNotes || null, reviewed_by: adminId })
      .eq("id", submissionId)

    if (updateErr) {
      toast(updateErr.message, "error")
      setSaving(false)
      return
    }

    // Log activity
    await supabase.from("submission_activity").insert({
      submission_id: submissionId,
      admin_id: adminId,
      action: reviewStatus === previousStatus ? "updated_notes" : `status_changed_to_${reviewStatus}`,
      notes: reviewNotes || null,
      previous_status: previousStatus,
      new_status: reviewStatus,
    })

    setSubmission((prev) => prev ? { ...prev, status: reviewStatus, review_notes: reviewNotes || null, reviewed_by: adminId } : prev)

    // Refresh activity log
    const { data: newActivity } = await supabase
      .from("submission_activity")
      .select("*, profiles!admin_id(full_name)")
      .eq("submission_id", submissionId)
      .order("created_at", { ascending: false })
    if (newActivity) setActivities(newActivity as unknown as ActivityEntry[])

    toast("Review saved.")
    setSaving(false)
  }

  // Quick actions
  const handleQuickAction = async (action: "flag" | "award" | "archive") => {
    if (!submission || !adminId) return

    const statusMap: Record<string, SubmissionStatus> = {
      flag: "flagged",
      award: "awarded",
    }

    const newStatus = statusMap[action]
    if (!newStatus && action !== "archive") return

    if (action === "award") {
      setConfirmAction("award")
      return
    }

    await executeAction(action === "archive" ? "reviewed" : newStatus!, action)
  }

  const executeAction = async (newStatus: SubmissionStatus, actionLabel: string) => {
    if (!submission || !adminId) return
    setSaving(true)
    const supabase = createClient()
    const previousStatus = submission.status

    await supabase.from("submissions").update({ status: newStatus, reviewed_by: adminId }).eq("id", submissionId)
    await supabase.from("submission_activity").insert({
      submission_id: submissionId,
      admin_id: adminId,
      action: actionLabel,
      notes: actionLabel === "flag" ? "Flagged for discussion" : actionLabel === "archive" ? "Archived from queue" : `Awarded`,
      previous_status: previousStatus,
      new_status: newStatus,
    })

    setSubmission((prev) => prev ? { ...prev, status: newStatus, reviewed_by: adminId } : prev)
    setReviewStatus(newStatus)

    const { data: newActivity } = await supabase
      .from("submission_activity")
      .select("*, profiles!admin_id(full_name)")
      .eq("submission_id", submissionId)
      .order("created_at", { ascending: false })
    if (newActivity) setActivities(newActivity as unknown as ActivityEntry[])

    toast(`Submission ${actionLabel === "archive" ? "archived" : actionLabel === "flag" ? "flagged" : "awarded"}.`)
    setSaving(false)
    setConfirmAction(null)
  }

  // Loading / Error
  if (loading) return <div className="flex h-64 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-brand-emerald-teal" /></div>

  if (error || !submission) return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-white/10 bg-white/[0.04] p-8 text-center">
      <AlertCircle className="mx-auto h-10 w-10 text-red-400/60" />
      <p className="mt-4 font-heading text-sm font-medium text-brand-silver/60">{error || "Not found."}</p>
      <Link href="/admin" className="mt-4 inline-flex items-center gap-2 font-body text-sm text-brand-emerald-teal hover:text-brand-soft-aqua"><ArrowLeft className="h-4 w-4" />Back to queue</Link>
    </div>
  )

  return (
    <>
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Back */}
        <Link href="/admin" className="inline-flex items-center gap-2 font-body text-sm text-brand-silver/60 transition-colors hover:text-brand-silver">
          <ArrowLeft className="h-4 w-4" />Back to Queue
        </Link>

        {/* Status */}
        <div className={`rounded-xl border p-4 ${STATUS_CONFIG[submission.status].bg}`}>
          <div className="flex items-center gap-3">
            {(() => { const Icon = STATUS_CONFIG[submission.status].icon; return <Icon className={`h-5 w-5 ${STATUS_CONFIG[submission.status].color} ${STATUS_CONFIG[submission.status].spinning ? "animate-spin" : ""}`} /> })()}
            <p className={`font-heading text-sm font-semibold ${STATUS_CONFIG[submission.status].color}`}>{STATUS_CONFIG[submission.status].label}</p>
            {submission.error_message && <p className="ml-2 font-body text-sm text-red-400/80">— {submission.error_message}</p>}
          </div>
        </div>

        {/* Two-column layout */}
        <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
          {/* ── LEFT COLUMN ── */}
          <div className="space-y-6">
            {/* Video */}
            <div>
              <h2 className="mb-3 font-heading text-lg font-semibold text-brand-white">Video</h2>
              <VideoPlayer videoPath={submission.video_path} />
            </div>

            {/* AI Summary */}
            {submission.ai_summary && (
              <div>
                <h2 className="mb-3 font-heading text-lg font-semibold text-brand-white">AI Summary</h2>
                <div className="rounded-xl border-l-4 border-brand-emerald-teal bg-white/[0.04] p-5">
                  <p className="font-body text-sm leading-relaxed text-brand-silver">{submission.ai_summary}</p>
                </div>
                {submission.ai_themes && submission.ai_themes.length > 0 && (
                  <div className="mt-4">
                    <h3 className="mb-2 flex items-center gap-2 font-heading text-sm font-medium text-brand-silver"><Lightbulb className="h-4 w-4" />Key Themes</h3>
                    <div className="flex flex-wrap gap-2">
                      {submission.ai_themes.map((t) => (
                        <span key={t} className={`rounded-full border px-3 py-1 font-body text-xs font-medium ${themeColor(t)}`}>{t}</span>
                      ))}
                    </div>
                  </div>
                )}
                {submission.ai_feasibility && (
                  <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.04] p-4">
                    <h3 className="mb-1 font-heading text-xs font-medium uppercase tracking-wider text-brand-silver/50">Feasibility</h3>
                    <p className="font-body text-sm text-brand-silver/80">{submission.ai_feasibility}</p>
                  </div>
                )}
              </div>
            )}

            {/* Transcript */}
            {submission.transcript && (
              <div>
                <button
                  onClick={() => setTranscriptOpen(!transcriptOpen)}
                  className="mb-3 flex w-full items-center justify-between"
                >
                  <h2 className="flex items-center gap-2 font-heading text-lg font-semibold text-brand-white">
                    <FileText className="h-5 w-5" />Transcript
                  </h2>
                  <div className="flex items-center gap-2">
                    <CopyButton text={submission.transcript} />
                    {transcriptOpen ? <ChevronUp className="h-4 w-4 text-brand-silver/50" /> : <ChevronDown className="h-4 w-4 text-brand-silver/50" />}
                  </div>
                </button>
                {transcriptOpen && (
                  <div className="max-h-[500px] overflow-y-auto rounded-xl border border-white/10 bg-white/[0.04] p-5">
                    <p className="whitespace-pre-wrap font-body text-sm leading-relaxed text-brand-silver/80">{submission.transcript}</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ── RIGHT COLUMN ── */}
          <div className="space-y-6">
            {/* User Profile Card */}
            {submitter && (
              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-5">
                <h3 className="mb-4 font-heading text-sm font-semibold text-brand-white">Submitter</h3>
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-emerald-teal text-sm font-bold text-brand-charcoal">
                      {submitter.full_name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="font-body text-sm font-medium text-brand-white">{submitter.full_name}</p>
                      <p className="font-body text-xs text-brand-silver/50">{submitter.email}</p>
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 text-sm">
                    {submitter.phone && (
                      <div className="flex items-center gap-2 text-brand-silver/70"><Phone className="h-3.5 w-3.5 shrink-0 text-brand-silver/40" />{submitter.phone}</div>
                    )}
                    {submitter.city && submitter.state && (
                      <div className="flex items-center gap-2 text-brand-silver/70"><MapPin className="h-3.5 w-3.5 shrink-0 text-brand-silver/40" />{submitter.city}, {submitter.state}</div>
                    )}
                    <div className="flex items-center gap-2 text-brand-silver/70"><Calendar className="h-3.5 w-3.5 shrink-0 text-brand-silver/40" />Joined {new Date(submitter.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</div>
                    <div className="flex items-center gap-2 text-brand-silver/70"><Hash className="h-3.5 w-3.5 shrink-0 text-brand-silver/40" />{submitter._submission_count} submission{submitter._submission_count !== 1 ? "s" : ""}</div>
                  </div>

                  <Link
                    href={`/admin?search=${encodeURIComponent(submitter.email)}`}
                    className="mt-2 block text-center font-body text-xs text-brand-emerald-teal transition-colors hover:text-brand-soft-aqua"
                  >
                    View all submissions by this user
                  </Link>
                </div>
              </div>
            )}

            {/* Review Actions */}
            <div className="rounded-xl border border-white/10 bg-white/[0.04] p-5">
              <h3 className="mb-4 font-heading text-sm font-semibold text-brand-white">Review</h3>

              {/* Status selector */}
              <div className="mb-3">
                <label className="mb-1 block font-body text-xs text-brand-silver/50">Status</label>
                <select
                  value={reviewStatus}
                  onChange={(e) => setReviewStatus(e.target.value as SubmissionStatus)}
                  className="w-full appearance-none rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2 font-body text-sm text-brand-white outline-none focus:border-brand-emerald-teal focus:ring-1 focus:ring-brand-emerald-teal/30 bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2012%2012%22%3E%3Cpath%20fill%3D%22%23D2D4D6%22%20d%3D%22M6%208L1%203h10z%22%2F%3E%3C%2Fsvg%3E')] bg-[length:12px] bg-[right_10px_center] bg-no-repeat pr-8"
                >
                  {REVIEW_STATUSES.map((s) => (
                    <option key={s} value={s}>{STATUS_CONFIG[s].label}</option>
                  ))}
                </select>
              </div>

              {/* Notes */}
              <div className="mb-4">
                <label className="mb-1 block font-body text-xs text-brand-silver/50">Internal Notes</label>
                <textarea
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  rows={4}
                  placeholder="Admin notes (not visible to the submitter)"
                  className="w-full rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2 font-body text-sm text-brand-white placeholder-brand-silver/40 outline-none transition-all focus:border-brand-emerald-teal focus:ring-1 focus:ring-brand-emerald-teal/30"
                />
              </div>

              <button
                onClick={handleSaveReview}
                disabled={saving}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-emerald-teal to-brand-soft-aqua px-4 py-2.5 font-heading text-sm font-semibold text-brand-charcoal shadow-lg shadow-brand-emerald-teal/20 transition-all hover:shadow-brand-emerald-teal/40 disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Review
              </button>
            </div>

            {/* Quick Actions */}
            <div className="rounded-xl border border-white/10 bg-white/[0.04] p-5">
              <h3 className="mb-3 font-heading text-sm font-semibold text-brand-white">Quick Actions</h3>
              <div className="space-y-2">
                <button
                  onClick={() => handleQuickAction("flag")}
                  disabled={saving || submission.status === "flagged"}
                  className="flex w-full items-center gap-2 rounded-lg border border-amber-400/20 px-3 py-2 font-body text-sm text-amber-400 transition-all hover:bg-amber-400/10 disabled:opacity-40"
                >
                  <Flag className="h-4 w-4" />Flag for Discussion
                </button>
                <button
                  onClick={() => handleQuickAction("award")}
                  disabled={saving || submission.status === "awarded"}
                  className="flex w-full items-center gap-2 rounded-lg border border-yellow-400/20 px-3 py-2 font-body text-sm text-yellow-400 transition-all hover:bg-yellow-400/10 disabled:opacity-40"
                >
                  <Trophy className="h-4 w-4" />Advance to Award
                </button>
                <button
                  onClick={() => handleQuickAction("archive")}
                  disabled={saving}
                  className="flex w-full items-center gap-2 rounded-lg border border-white/10 px-3 py-2 font-body text-sm text-brand-silver/60 transition-all hover:bg-white/[0.06] disabled:opacity-40"
                >
                  <Archive className="h-4 w-4" />Archive
                </button>
              </div>
            </div>

            {/* Activity Log */}
            <div className="rounded-xl border border-white/10 bg-white/[0.04] p-5">
              <h3 className="mb-4 font-heading text-sm font-semibold text-brand-white">Activity Log</h3>
              {activities.length === 0 ? (
                <p className="font-body text-xs text-brand-silver/40">No activity yet.</p>
              ) : (
                <div className="relative space-y-4 pl-4">
                  {/* Timeline line */}
                  <div className="absolute bottom-0 left-[7px] top-1 w-px bg-white/10" />

                  {activities.map((a) => (
                    <div key={a.id} className="relative">
                      <div className="absolute -left-4 top-1.5 h-2 w-2 rounded-full bg-brand-silver/30" />
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-body text-xs font-medium text-brand-white">
                            {a.profiles?.full_name ?? "Admin"}
                          </p>
                          <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-body text-[10px] text-brand-silver/60">
                            {a.action.replace(/_/g, " ")}
                          </span>
                        </div>
                        {a.notes && (
                          <p className="mt-0.5 font-body text-xs text-brand-silver/50">{a.notes}</p>
                        )}
                        {a.previous_status && a.new_status && a.previous_status !== a.new_status && (
                          <p className="mt-0.5 font-body text-[11px] text-brand-silver/40">
                            {a.previous_status} → {a.new_status}
                          </p>
                        )}
                        <p className="mt-0.5 font-body text-[11px] text-brand-silver/30">
                          {new Date(a.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Award confirmation modal */}
      {confirmAction === "award" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-brand-charcoal p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-yellow-400" />
                <h3 className="font-heading text-lg font-semibold text-brand-white">Confirm Award</h3>
              </div>
              <button onClick={() => setConfirmAction(null)} className="text-brand-silver/50 hover:text-brand-silver"><X className="h-5 w-5" /></button>
            </div>
            <p className="font-body text-sm text-brand-silver">
              This will advance the submission to <strong className="text-yellow-400">Awarded</strong> status. This action is logged and visible to the submitter.
            </p>
            <div className="mt-5 flex gap-2">
              <button
                onClick={() => executeAction("awarded", "award")}
                disabled={saving}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-yellow-500 px-4 py-2.5 font-heading text-sm font-semibold text-brand-charcoal transition-all hover:bg-yellow-400 disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trophy className="h-4 w-4" />}
                Confirm Award
              </button>
              <button
                onClick={() => setConfirmAction(null)}
                disabled={saving}
                className="rounded-xl border border-white/10 px-4 py-2.5 font-body text-sm text-brand-silver hover:bg-white/[0.06] disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
