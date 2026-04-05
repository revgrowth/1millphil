"use client"

import { useEffect, useState, useCallback } from "react"
import { useParams, useRouter } from "next/navigation"
import Link from "next/link"
import {
  Loader2,
  AlertCircle,
  ArrowLeft,
  User,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Shield,
  ShieldOff,
  Trash2,
  X,
  CheckCircle2,
  Sparkles,
  Flag,
  Trophy,
  XCircle,
  FileVideo,
  ExternalLink,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { toast } from "@/components/ui/toast"
import type { Profile, Submission, SubmissionStatus } from "@/types/database"

const STATUS_CONFIG: Record<SubmissionStatus, { label: string; color: string; bg: string; icon: React.ElementType; spinning: boolean }> = {
  processing: { label: "Processing", color: "text-brand-silver", bg: "bg-brand-silver/10 border-brand-silver/20", icon: Loader2, spinning: true },
  transcribing: { label: "Transcribing", color: "text-blue-400", bg: "bg-blue-400/10 border-blue-400/20", icon: Loader2, spinning: true },
  summarizing: { label: "Summarizing", color: "text-brand-emerald-teal", bg: "bg-brand-emerald-teal/10 border-brand-emerald-teal/20", icon: Sparkles, spinning: true },
  ready: { label: "Ready", color: "text-green-400", bg: "bg-green-400/10 border-green-400/20", icon: CheckCircle2, spinning: false },
  reviewed: { label: "Reviewed", color: "text-blue-400", bg: "bg-blue-400/10 border-blue-400/20", icon: CheckCircle2, spinning: false },
  flagged: { label: "Flagged", color: "text-amber-400", bg: "bg-amber-400/10 border-amber-400/20", icon: Flag, spinning: false },
  awarded: { label: "Awarded", color: "text-yellow-400", bg: "bg-yellow-400/10 border-yellow-400/20", icon: Trophy, spinning: false },
  error: { label: "Error", color: "text-red-400", bg: "bg-red-400/10 border-red-400/20", icon: XCircle, spinning: false },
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

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  })
}

function formatDateTime(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })
}

export default function AdminUserDetailPage() {
  const params = useParams()
  const router = useRouter()
  const userId = params.id as string

  const [profile, setProfile] = useState<Profile | null>(null)
  const [submissions, setSubmissions] = useState<Submission[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  // Admin toggle
  const [toggling, setToggling] = useState(false)

  // Delete
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState("")
  const [deleting, setDeleting] = useState(false)

  const loadData = useCallback(async () => {
    const supabase = createClient()

    const [profileRes, subsRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", userId).single(),
      supabase
        .from("submissions")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
    ])

    if (profileRes.error) {
      setError(
        profileRes.error.code === "PGRST116"
          ? "User not found."
          : profileRes.error.message
      )
    } else {
      setProfile(profileRes.data)
    }

    if (subsRes.data) {
      setSubmissions(subsRes.data)
    }

    setLoading(false)
  }, [userId])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleToggleAdmin = async () => {
    if (!profile) return
    setToggling(true)

    const res = await fetch("/api/admin/toggle-admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: profile.id,
        isAdmin: !profile.is_admin,
      }),
    })

    const data = await res.json()
    setToggling(false)

    if (!res.ok) {
      toast(data.error || "Failed to update admin status.", "error")
      return
    }

    setProfile((prev) =>
      prev ? { ...prev, is_admin: data.isAdmin } : prev
    )
    toast(
      data.isAdmin
        ? `${profile.full_name} is now an admin.`
        : `Admin status removed from ${profile.full_name}.`
    )
  }

  const handleDelete = async () => {
    if (deleteConfirm !== "DELETE" || !profile) return
    setDeleting(true)

    const res = await fetch("/api/admin/delete-user", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: profile.id }),
    })

    const data = await res.json()

    if (!res.ok) {
      toast(data.error || "Failed to delete user.", "error")
      setDeleting(false)
      return
    }

    toast("User account deleted.")
    router.push("/admin/users")
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-emerald-teal" />
      </div>
    )
  }

  if (error || !profile) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-white/10 bg-white/[0.04] p-8 text-center">
        <AlertCircle className="mx-auto h-10 w-10 text-red-400/60" />
        <p className="mt-4 font-heading text-sm font-medium text-brand-silver/60">
          {error || "User not found."}
        </p>
        <Link
          href="/admin/users"
          className="mt-4 inline-flex items-center gap-2 font-body text-sm text-brand-emerald-teal hover:text-brand-soft-aqua"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to users
        </Link>
      </div>
    )
  }

  return (
    <>
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Back */}
        <Link
          href="/admin/users"
          className="inline-flex items-center gap-2 font-body text-sm text-brand-silver/60 transition-colors hover:text-brand-silver"
        >
          <ArrowLeft className="h-4 w-4" />
          All Users
        </Link>

        {/* Profile Card */}
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-6">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            {/* Left — Info */}
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand-emerald-teal text-xl font-bold text-brand-charcoal">
                {profile.full_name.charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-heading text-xl font-bold text-brand-white">
                    {profile.full_name}
                  </h1>
                  {profile.is_admin && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-red-500/10 px-2 py-0.5 font-body text-xs font-medium text-red-400">
                      <Shield className="h-3 w-3" />
                      Admin
                    </span>
                  )}
                </div>

                <div className="mt-3 space-y-1.5 font-body text-sm text-brand-silver/70">
                  <div className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 text-brand-silver/40" />
                    {profile.email}
                  </div>
                  {profile.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="h-3.5 w-3.5 text-brand-silver/40" />
                      {profile.phone}
                    </div>
                  )}
                  {profile.address_line_1 && (
                    <div className="flex items-start gap-2">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-silver/40" />
                      <span>
                        {profile.address_line_1}
                        {profile.address_line_2 && `, ${profile.address_line_2}`}
                        <br />
                        {profile.city}, {profile.state} {profile.zip}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <Calendar className="h-3.5 w-3.5 text-brand-silver/40" />
                    Joined {formatDate(profile.created_at)}
                  </div>
                </div>
              </div>
            </div>

            {/* Right — Actions */}
            <div className="flex shrink-0 flex-col gap-2 sm:items-end">
              <button
                onClick={handleToggleAdmin}
                disabled={toggling}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 font-body text-sm transition-all disabled:opacity-50 ${
                  profile.is_admin
                    ? "border-red-500/20 text-red-400 hover:bg-red-500/10"
                    : "border-brand-emerald-teal/20 text-brand-emerald-teal hover:bg-brand-emerald-teal/10"
                }`}
              >
                {toggling ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : profile.is_admin ? (
                  <ShieldOff className="h-4 w-4" />
                ) : (
                  <Shield className="h-4 w-4" />
                )}
                {profile.is_admin ? "Remove Admin" : "Make Admin"}
              </button>

              <button
                onClick={() => setShowDeleteModal(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-red-500/20 px-4 py-2.5 font-body text-sm text-red-400 transition-all hover:bg-red-500/10"
              >
                <Trash2 className="h-4 w-4" />
                Delete Account
              </button>
            </div>
          </div>
        </div>

        {/* Submissions */}
        <div>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-heading text-lg font-semibold text-brand-white">
              Submissions ({submissions.length})
            </h2>
          </div>

          {submissions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 py-12 text-center">
              <FileVideo className="mx-auto h-8 w-8 text-brand-silver/20" />
              <p className="mt-3 font-body text-sm text-brand-silver/40">
                This user has no submissions.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {submissions.map((sub) => (
                <Link
                  key={sub.id}
                  href={`/admin/submissions/${sub.id}`}
                  className="group flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] p-4 transition-all hover:border-white/20 hover:bg-white/[0.06]"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-body text-sm font-medium text-brand-white group-hover:text-brand-emerald-teal">
                      {sub.ai_summary
                        ? sub.ai_summary.length > 120
                          ? sub.ai_summary.slice(0, 120) + "…"
                          : sub.ai_summary
                        : "Processing…"}
                    </p>
                    <p className="mt-1 font-body text-xs text-brand-silver/50">
                      {formatDateTime(sub.created_at)}
                      {sub.video_duration_seconds != null && (
                        <>
                          {" · "}
                          {Math.floor(sub.video_duration_seconds / 60)}:
                          {String(sub.video_duration_seconds % 60).padStart(2, "0")}
                        </>
                      )}
                    </p>
                  </div>
                  <div className="ml-4 flex shrink-0 items-center gap-3">
                    <StatusBadge status={sub.status} />
                    <ExternalLink className="h-4 w-4 text-brand-silver/30 group-hover:text-brand-emerald-teal" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Delete confirmation modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-brand-charcoal p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-red-400" />
                <h3 className="font-heading text-lg font-semibold text-brand-white">
                  Delete User Account
                </h3>
              </div>
              <button
                onClick={() => {
                  setShowDeleteModal(false)
                  setDeleteConfirm("")
                }}
                className="text-brand-silver/50 hover:text-brand-silver"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="font-body text-sm leading-relaxed text-brand-silver">
              This will permanently delete{" "}
              <strong className="text-brand-white">{profile.full_name}</strong>
              &apos;s account, including all submissions and videos.{" "}
              <strong className="text-red-400">This cannot be undone.</strong>
            </p>

            <div className="mt-4">
              <label className="mb-1.5 block font-body text-sm text-brand-silver/60">
                Type <strong className="text-brand-white">DELETE</strong> to
                confirm
              </label>
              <input
                type="text"
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                placeholder="DELETE"
                className="w-full rounded-xl border border-white/10 bg-white/[0.06] px-4 py-3 font-body text-sm text-brand-white placeholder-brand-silver/40 outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500/30"
              />
            </div>

            <div className="mt-5 flex gap-2">
              <button
                onClick={handleDelete}
                disabled={deleteConfirm !== "DELETE" || deleting}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 font-heading text-sm font-semibold text-white transition-all hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deleting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
                {deleting ? "Deleting…" : "Delete Account"}
              </button>
              <button
                onClick={() => {
                  setShowDeleteModal(false)
                  setDeleteConfirm("")
                }}
                disabled={deleting}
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
