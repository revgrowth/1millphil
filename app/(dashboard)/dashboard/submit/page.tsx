"use client"

import { useEffect, useState, useRef, useCallback } from "react"
import { useRouter } from "next/navigation"
import {
  Loader2,
  UploadCloud,
  FileVideo,
  X,
  AlertCircle,
  CheckCircle,
  Timer,
  Sparkles,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"

const ACCEPTED_TYPES: Record<string, string> = {
  "video/mp4": ".mp4",
  "video/quicktime": ".mov",
  "video/webm": ".webm",
}
const ACCEPTED_EXTENSIONS = [".mp4", ".mov", ".webm"]
const MAX_SIZE_BYTES = 500 * 1024 * 1024 // 500 MB
const MAX_DURATION_SECONDS = 10 * 60 // 10 minutes
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

function CooldownDisplay({ nextSubmitAt }: { nextSubmitAt: Date }) {
  const [now, setNow] = useState(new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const diff = nextSubmitAt.getTime() - now.getTime()
  if (diff <= 0) return null

  const days = Math.floor(diff / 86_400_000)
  const hours = Math.floor((diff % 86_400_000) / 3_600_000)
  const minutes = Math.floor((diff % 3_600_000) / 60_000)

  return (
    <div className="mx-auto max-w-2xl">
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-8 text-center backdrop-blur-xl">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-amber-400/10">
          <Timer className="h-8 w-8 text-amber-400" />
        </div>
        <h2 className="font-heading text-xl font-bold text-brand-white">
          Submission Cooldown
        </h2>
        <p className="mt-3 font-body text-sm text-brand-silver">
          You can submit again in
        </p>
        <div className="mt-4 flex items-center justify-center gap-3">
          {days > 0 && (
            <div className="rounded-xl bg-white/[0.06] px-4 py-3 text-center">
              <p className="font-heading text-2xl font-bold text-brand-white">
                {days}
              </p>
              <p className="font-body text-xs text-brand-silver/60">days</p>
            </div>
          )}
          <div className="rounded-xl bg-white/[0.06] px-4 py-3 text-center">
            <p className="font-heading text-2xl font-bold text-brand-white">
              {hours}
            </p>
            <p className="font-body text-xs text-brand-silver/60">hours</p>
          </div>
          <div className="rounded-xl bg-white/[0.06] px-4 py-3 text-center">
            <p className="font-heading text-2xl font-bold text-brand-white">
              {minutes}
            </p>
            <p className="font-body text-xs text-brand-silver/60">min</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function SubmitPage() {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const xhrRef = useRef<XMLHttpRequest | null>(null)

  const [loading, setLoading] = useState(true)
  const [userId, setUserId] = useState("")
  const [cooldownUntil, setCooldownUntil] = useState<Date | null>(null)

  // File state
  const [file, setFile] = useState<File | null>(null)
  const [duration, setDuration] = useState<number | null>(null)
  const [fileError, setFileError] = useState("")
  const [isDragging, setIsDragging] = useState(false)

  // Upload state
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadedPath, setUploadedPath] = useState("")

  // Submit state
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [globalError, setGlobalError] = useState("")

  useEffect(() => {
    async function load() {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      setUserId(user.id)

      // Check cooldown
      const { data } = await supabase
        .from("submissions")
        .select("created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)

      if (data && data.length > 0) {
        const lastSubmit = new Date(data[0].created_at)
        const cooldownEnd = new Date(lastSubmit.getTime() + SEVEN_DAYS_MS)
        if (cooldownEnd > new Date()) {
          setCooldownUntil(cooldownEnd)
        }
      }

      setLoading(false)
    }
    load()
  }, [])

  // --- File validation ---
  const validateFile = useCallback(
    (f: File): Promise<string | null> => {
      return new Promise((resolve) => {
        // Extension check
        const ext = "." + f.name.split(".").pop()?.toLowerCase()
        if (!ACCEPTED_EXTENSIONS.includes(ext)) {
          resolve(
            `Invalid file type "${ext}". Accepted formats: ${ACCEPTED_EXTENSIONS.join(", ")}`
          )
          return
        }

        // MIME type check
        if (!ACCEPTED_TYPES[f.type]) {
          resolve(
            `Invalid MIME type "${f.type}". Please upload an MP4, MOV, or WebM video.`
          )
          return
        }

        // Size check
        if (f.size > MAX_SIZE_BYTES) {
          resolve(
            `File is ${formatBytes(f.size)}. Maximum size is ${formatBytes(MAX_SIZE_BYTES)}.`
          )
          return
        }

        // Duration check via hidden video element
        const video = document.createElement("video")
        video.preload = "metadata"

        video.onloadedmetadata = () => {
          URL.revokeObjectURL(video.src)
          if (video.duration > MAX_DURATION_SECONDS) {
            const mins = Math.floor(video.duration / 60)
            const secs = Math.floor(video.duration % 60)
            resolve(
              `Video is ${mins}:${String(secs).padStart(2, "0")} long. Maximum duration is 10 minutes.`
            )
          } else {
            setDuration(Math.round(video.duration))
            resolve(null)
          }
        }

        video.onerror = () => {
          URL.revokeObjectURL(video.src)
          resolve("Unable to read video metadata. The file may be corrupted.")
        }

        video.src = URL.createObjectURL(f)
      })
    },
    []
  )

  const handleFileSelect = useCallback(
    async (f: File) => {
      setFileError("")
      setGlobalError("")
      setUploadedPath("")
      setUploadProgress(0)

      const error = await validateFile(f)
      if (error) {
        setFileError(error)
        return
      }
      setFile(f)
    },
    [validateFile]
  )

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setIsDragging(false)
      const f = e.dataTransfer.files[0]
      if (f) handleFileSelect(f)
    },
    [handleFileSelect]
  )

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) handleFileSelect(f)
    // Reset so re-selecting the same file works
    e.target.value = ""
  }

  const removeFile = () => {
    setFile(null)
    setDuration(null)
    setFileError("")
    setUploadedPath("")
    setUploadProgress(0)
    if (xhrRef.current) {
      xhrRef.current.abort()
      xhrRef.current = null
    }
    setUploading(false)
  }

  // --- Upload via XHR for progress tracking ---
  const handleUpload = useCallback(async () => {
    if (!file || !userId) return
    setUploading(true)
    setUploadProgress(0)
    setGlobalError("")

    const supabase = createClient()
    const uuid = crypto.randomUUID()
    const storagePath = `${userId}/${uuid}/${file.name}`

    // Get the session to authenticate the XHR
    const {
      data: { session },
    } = await supabase.auth.getSession()

    if (!session) {
      setGlobalError("Session expired. Please log in again.")
      setUploading(false)
      return
    }

    const url = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/videos/${storagePath}`

    const xhr = new XMLHttpRequest()
    xhrRef.current = xhr

    xhr.upload.addEventListener("progress", (e) => {
      if (e.lengthComputable) {
        setUploadProgress(Math.round((e.loaded / e.total) * 100))
      }
    })

    xhr.addEventListener("load", () => {
      xhrRef.current = null
      if (xhr.status >= 200 && xhr.status < 300) {
        setUploadedPath(storagePath)
        setUploading(false)
      } else {
        let msg = "Upload failed."
        try {
          const resp = JSON.parse(xhr.responseText)
          msg = resp.message || resp.error || msg
        } catch {
          // ignore parse errors
        }
        setGlobalError(msg)
        setUploading(false)
      }
    })

    xhr.addEventListener("error", () => {
      xhrRef.current = null
      setGlobalError("Upload failed. Please check your connection and try again.")
      setUploading(false)
    })

    xhr.addEventListener("abort", () => {
      xhrRef.current = null
      setUploading(false)
    })

    xhr.open("POST", url)
    xhr.setRequestHeader("Authorization", `Bearer ${session.access_token}`)
    xhr.setRequestHeader("x-upsert", "false")

    const formData = new FormData()
    formData.append("cacheControl", "3600")
    formData.append("", file)

    xhr.send(formData)
  }, [file, userId])

  const cancelUpload = () => {
    if (xhrRef.current) {
      xhrRef.current.abort()
      xhrRef.current = null
    }
    setUploading(false)
    setUploadProgress(0)
    setUploadedPath("")
  }

  // --- Final submit ---
  const handleSubmit = async () => {
    if (!uploadedPath || !userId || !duration) return
    setSubmitting(true)
    setGlobalError("")

    const supabase = createClient()

    // Insert submission
    const { data: submission, error: insertError } = await supabase
      .from("submissions")
      .insert({
        user_id: userId,
        video_path: uploadedPath,
        video_duration_seconds: duration,
        status: "processing",
      })
      .select("id")
      .single()

    if (insertError || !submission) {
      setGlobalError(insertError?.message || "Failed to create submission.")
      setSubmitting(false)
      return
    }

    // Kick off processing pipeline
    const res = await fetch("/api/process-submission", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ submissionId: submission.id }),
    })

    if (!res.ok) {
      // Submission is created, processing will be retried. Still redirect.
    }

    setSubmitted(true)
    setTimeout(() => {
      router.push(`/dashboard/submissions/${submission.id}`)
    }, 2500)
  }

  // --- Loading ---
  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-emerald-teal" />
      </div>
    )
  }

  // --- Cooldown ---
  if (cooldownUntil) {
    return <CooldownDisplay nextSubmitAt={cooldownUntil} />
  }

  // --- Success ---
  if (submitted) {
    return (
      <div className="mx-auto max-w-2xl">
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-8 text-center backdrop-blur-xl">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-brand-emerald-teal/10">
            <CheckCircle className="h-8 w-8 text-brand-emerald-teal" />
          </div>
          <h2 className="font-heading text-xl font-bold text-brand-white">
            Submission Received!
          </h2>
          <p className="mt-3 font-body text-sm leading-relaxed text-brand-silver">
            Your video is being processed. We&apos;ll notify you when the
            transcript and summary are ready.
          </p>
          <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-brand-emerald-teal/10 px-4 py-2 text-sm text-brand-emerald-teal">
            <Sparkles className="h-4 w-4" />
            Redirecting to your submission…
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      {/* Heading */}
      <div className="text-center">
        <h1 className="font-accent text-2xl italic leading-tight text-brand-white sm:text-3xl">
          What Would You Do With $1 Million
          <br />
          to Help the World?
        </h1>
        <p className="mt-3 font-body text-sm leading-relaxed text-brand-silver">
          Record or upload a video telling us your idea.
          <br />
          Be specific. Be honest. Be you.
        </p>
      </div>

      {/* Error */}
      {globalError && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-4">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <p className="font-body text-sm text-red-400">{globalError}</p>
        </div>
      )}

      {/* Upload Card */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur-xl">
        {!file ? (
          /* ── Drop Zone ── */
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setIsDragging(true)
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-12 transition-all ${
              isDragging
                ? "border-brand-emerald-teal bg-brand-emerald-teal/5"
                : "border-white/15 hover:border-brand-emerald-teal/50 hover:bg-white/[0.02]"
            }`}
          >
            <UploadCloud
              className={`h-12 w-12 transition-colors ${
                isDragging
                  ? "text-brand-emerald-teal"
                  : "text-brand-silver/40"
              }`}
            />
            <p className="mt-4 font-body text-sm font-medium text-brand-white">
              Drag & drop your video here
            </p>
            <p className="mt-1 font-body text-xs text-brand-silver/50">
              or click to browse files
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <span className="rounded-md bg-white/[0.06] px-2 py-0.5 font-body text-[11px] text-brand-silver/60">
                MP4, MOV, WebM
              </span>
              <span className="rounded-md bg-white/[0.06] px-2 py-0.5 font-body text-[11px] text-brand-silver/60">
                Max 500 MB
              </span>
              <span className="rounded-md bg-white/[0.06] px-2 py-0.5 font-body text-[11px] text-brand-silver/60">
                Max 10 min
              </span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
              onChange={handleInputChange}
              className="hidden"
            />
          </div>
        ) : (
          /* ── File Selected / Uploading / Uploaded ── */
          <div className="space-y-4">
            {/* File info */}
            <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.06] p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-emerald-teal/10">
                <FileVideo className="h-5 w-5 text-brand-emerald-teal" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-body text-sm font-medium text-brand-white">
                  {file.name}
                </p>
                <p className="font-body text-xs text-brand-silver/50">
                  {formatBytes(file.size)}
                  {duration &&
                    ` · ${Math.floor(duration / 60)}:${String(duration % 60).padStart(2, "0")}`}
                </p>
              </div>

              {/* Status icon / remove */}
              {uploadedPath ? (
                <CheckCircle className="h-5 w-5 shrink-0 text-brand-emerald-teal" />
              ) : !uploading ? (
                <button
                  onClick={removeFile}
                  className="shrink-0 rounded-lg p-1 text-brand-silver/50 transition-colors hover:bg-white/10 hover:text-brand-white"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : null}
            </div>

            {/* Progress bar */}
            {(uploading || uploadedPath) && (
              <div>
                <div className="flex items-center justify-between">
                  <p className="font-body text-xs text-brand-silver/60">
                    {uploadedPath
                      ? "Upload complete"
                      : `Uploading… ${uploadProgress}%`}
                  </p>
                  {uploading && (
                    <button
                      onClick={cancelUpload}
                      className="font-body text-xs text-red-400 transition-colors hover:text-red-300"
                    >
                      Cancel
                    </button>
                  )}
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      uploadedPath
                        ? "bg-brand-emerald-teal"
                        : "bg-gradient-to-r from-brand-emerald-teal to-brand-soft-aqua"
                    }`}
                    style={{
                      width: `${uploadedPath ? 100 : uploadProgress}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* Action buttons */}
            <div className="flex flex-col gap-2 sm:flex-row">
              {!uploading && !uploadedPath && (
                <>
                  <button
                    onClick={handleUpload}
                    className="group flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-emerald-teal to-brand-soft-aqua px-5 py-3 font-heading text-sm font-semibold text-brand-charcoal shadow-lg shadow-brand-emerald-teal/20 transition-all hover:shadow-brand-emerald-teal/40"
                  >
                    <UploadCloud className="h-4 w-4" />
                    Upload Video
                  </button>
                  <button
                    onClick={removeFile}
                    className="flex items-center justify-center gap-2 rounded-xl border border-white/10 px-5 py-3 font-body text-sm text-brand-silver transition-all hover:bg-white/[0.06]"
                  >
                    Choose Different File
                  </button>
                </>
              )}

              {uploadedPath && (
                <button
                  onClick={handleSubmit}
                  disabled={submitting}
                  className="group flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-emerald-teal to-brand-soft-aqua px-5 py-3 font-heading text-sm font-semibold text-brand-charcoal shadow-lg shadow-brand-emerald-teal/20 transition-all hover:shadow-brand-emerald-teal/40 disabled:opacity-50"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  {submitting ? "Submitting…" : "Submit My Idea"}
                </button>
              )}
            </div>
          </div>
        )}

        {/* File validation error */}
        {fileError && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-500/20 bg-red-500/10 p-3">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <p className="font-body text-sm text-red-400">{fileError}</p>
          </div>
        )}
      </div>

      {/* Guidelines */}
      <div className="rounded-xl border border-white/10 bg-white/[0.04] p-5">
        <h3 className="font-heading text-sm font-semibold text-brand-white">
          Submission Guidelines
        </h3>
        <ul className="mt-3 space-y-2 font-body text-sm text-brand-silver/70">
          <li className="flex items-start gap-2">
            <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-brand-emerald-teal" />
            Keep your video under 10 minutes — concise pitches are stronger
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-brand-emerald-teal" />
            Explain your idea clearly: what it is, who it helps, and how it works
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-brand-emerald-teal" />
            Be authentic — personality matters as much as the idea itself
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-brand-emerald-teal" />
            You can submit once every 7 days
          </li>
        </ul>
      </div>
    </div>
  )
}
