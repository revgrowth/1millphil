"use client"

import { useState, useEffect, useCallback } from "react"
import Link from "next/link"
import { Mail, Loader2, ArrowLeft, CheckCircle } from "lucide-react"
import { createClient } from "@/lib/supabase/client"

const COOLDOWN_SECONDS = 60

export default function VerifyEmailPage() {
  const [email, setEmail] = useState<string | null>(null)
  const [isResending, setIsResending] = useState(false)
  const [resendSuccess, setResendSuccess] = useState(false)
  const [error, setError] = useState("")
  const [cooldown, setCooldown] = useState(0)

  // Try to get the email from the current session (user just signed up)
  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user?.email) {
        setEmail(session.user.email)
      }
    })
  }, [])

  // Cooldown timer
  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  const handleResend = useCallback(async () => {
    if (cooldown > 0 || !email) return
    setIsResending(true)
    setError("")
    setResendSuccess(false)

    try {
      const supabase = createClient()
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email,
      })

      if (resendError) {
        setError(resendError.message)
      } else {
        setResendSuccess(true)
        setCooldown(COOLDOWN_SECONDS)
      }
    } catch {
      setError("Failed to resend verification email.")
    } finally {
      setIsResending(false)
    }
  }, [cooldown, email])

  return (
    <div className="w-full max-w-md">
      {/* Header */}
      <div className="mb-8 text-center">
        <h1 className="font-accent text-3xl italic text-brand-white">
          1MillPhil
        </h1>
      </div>

      {/* Card */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-8 shadow-2xl backdrop-blur-xl">
        <div className="flex flex-col items-center text-center">
          {/* Icon */}
          <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-brand-emerald-teal/10">
            <Mail className="h-8 w-8 text-brand-emerald-teal" />
          </div>

          <h2 className="font-heading text-xl font-bold text-brand-white">
            Check your email
          </h2>
          <p className="mt-3 font-body text-sm leading-relaxed text-brand-silver">
            We&apos;ve sent a verification link to
            {email ? (
              <span className="mt-1 block font-medium text-brand-white">
                {email}
              </span>
            ) : (
              <span className="mt-1 block text-brand-silver/60">
                your email address
              </span>
            )}
          </p>
          <p className="mt-4 font-body text-sm text-brand-silver/60">
            Click the link in the email to verify your account and continue
            setting up your profile.
          </p>

          {/* Error */}
          {error && (
            <p className="mt-4 font-body text-sm text-red-400">{error}</p>
          )}

          {/* Success */}
          {resendSuccess && (
            <div className="mt-4 flex items-center gap-2 text-brand-emerald-teal">
              <CheckCircle className="h-4 w-4" />
              <p className="font-body text-sm">Verification email resent!</p>
            </div>
          )}

          {/* Resend Button */}
          <button
            type="button"
            onClick={handleResend}
            disabled={isResending || cooldown > 0 || !email}
            className="mt-6 inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-6 py-3 font-body text-sm font-medium text-brand-white transition-all hover:border-white/20 hover:bg-white/[0.1] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isResending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Mail className="h-4 w-4" />
            )}
            {cooldown > 0
              ? `Resend in ${cooldown}s`
              : "Resend verification email"}
          </button>

          {/* Divider */}
          <div className="my-6 h-px w-full bg-white/10" />

          {/* Back to login */}
          <Link
            href="/login"
            className="inline-flex items-center gap-2 font-body text-sm text-brand-silver/60 transition-colors hover:text-brand-silver"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to sign in
          </Link>
        </div>
      </div>
    </div>
  )
}
