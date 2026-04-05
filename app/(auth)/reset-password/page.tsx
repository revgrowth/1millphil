"use client"

import { useState, useCallback } from "react"
import Link from "next/link"
import { Turnstile } from "@marsidev/react-turnstile"
import { Loader2, ArrowLeft, AlertCircle, KeyRound, CheckCircle } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { resetPasswordSchema } from "@/lib/validations/auth"

export default function ResetPasswordPage() {
  const [email, setEmail] = useState("")
  const [emailError, setEmailError] = useState("")
  const [globalError, setGlobalError] = useState("")
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [emailSent, setEmailSent] = useState(false)

  const handleCaptchaSuccess = useCallback((token: string) => {
    setCaptchaToken(token)
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setEmailError("")
    setGlobalError("")

    const result = resetPasswordSchema.safeParse({ email })
    if (!result.success) {
      setEmailError(result.error.issues[0].message)
      return
    }

    if (!captchaToken) {
      setGlobalError("Please complete the captcha verification.")
      return
    }

    setIsSubmitting(true)

    try {
      // Verify captcha server-side
      const captchaRes = await fetch("/api/verify-captcha", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: captchaToken }),
      })
      const captchaData = await captchaRes.json()

      if (!captchaData.success) {
        setGlobalError(captchaData.error || "Captcha verification failed.")
        setIsSubmitting(false)
        return
      }

      const supabase = createClient()
      const { error } = await supabase.auth.resetPasswordForEmail(
        result.data.email,
        { redirectTo: `${window.location.origin}/update-password` }
      )

      if (error) {
        setGlobalError(error.message)
        setIsSubmitting(false)
        return
      }

      setEmailSent(true)
    } catch {
      setGlobalError("Something went wrong. Please try again.")
    } finally {
      setIsSubmitting(false)
    }
  }

  // Success state
  if (emailSent) {
    return (
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <h1 className="font-accent text-3xl italic text-brand-white">
            1MillPhil
          </h1>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-8 shadow-2xl backdrop-blur-xl">
          <div className="flex flex-col items-center text-center">
            <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-brand-emerald-teal/10">
              <CheckCircle className="h-8 w-8 text-brand-emerald-teal" />
            </div>

            <h2 className="font-heading text-xl font-bold text-brand-white">
              Check your email
            </h2>
            <p className="mt-3 font-body text-sm leading-relaxed text-brand-silver">
              If an account exists for{" "}
              <span className="font-medium text-brand-white">{email}</span>,
              we&apos;ve sent a password reset link.
            </p>
            <p className="mt-4 font-body text-sm text-brand-silver/60">
              Didn&apos;t receive it? Check your spam folder or try again.
            </p>

            <button
              type="button"
              onClick={() => {
                setEmailSent(false)
                setCaptchaToken(null)
              }}
              className="mt-6 inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-6 py-3 font-body text-sm font-medium text-brand-white transition-all hover:border-white/20 hover:bg-white/[0.1]"
            >
              Try a different email
            </button>

            <div className="my-6 h-px w-full bg-white/10" />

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

  return (
    <div className="w-full max-w-md">
      {/* Header */}
      <div className="mb-8 text-center">
        <h1 className="font-accent text-3xl italic text-brand-white">
          1MillPhil
        </h1>
        <p className="mt-2 font-body text-sm text-brand-silver">
          Reset your password
        </p>
      </div>

      {/* Card */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-8 shadow-2xl backdrop-blur-xl">
        {/* Icon */}
        <div className="mb-6 flex justify-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-deep-blue/20">
            <KeyRound className="h-7 w-7 text-brand-deep-blue" />
          </div>
        </div>

        <p className="mb-6 text-center font-body text-sm text-brand-silver">
          Enter the email address associated with your account and we&apos;ll
          send you a link to reset your password.
        </p>

        {/* Error */}
        {globalError && (
          <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-500/20 bg-red-500/10 p-3">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <p className="font-body text-sm text-red-400">{globalError}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Email */}
          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block font-body text-sm font-medium text-brand-silver"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                setEmailError("")
                setGlobalError("")
              }}
              placeholder="you@example.com"
              className={`w-full rounded-xl border bg-white/[0.06] px-4 py-3 font-body text-sm text-brand-white placeholder-brand-silver/40 outline-none transition-all focus:ring-1 ${
                emailError
                  ? "border-red-500/50 focus:border-red-500 focus:ring-red-500/30"
                  : "border-white/10 focus:border-brand-emerald-teal focus:ring-brand-emerald-teal/30"
              }`}
            />
            {emailError && (
              <p className="mt-1 font-body text-xs text-red-400">
                {emailError}
              </p>
            )}
          </div>

          {/* Turnstile */}
          <div className="flex justify-center pt-1">
            <Turnstile
              siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
              onSuccess={handleCaptchaSuccess}
              onError={() => setCaptchaToken(null)}
              onExpire={() => setCaptchaToken(null)}
              options={{ theme: "dark", size: "normal" }}
            />
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={isSubmitting || !captchaToken}
            className="group flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-emerald-teal to-brand-soft-aqua px-4 py-3 font-heading text-sm font-semibold text-brand-charcoal shadow-lg shadow-brand-emerald-teal/20 transition-all hover:shadow-brand-emerald-teal/40 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              "Send Reset Link"
            )}
          </button>
        </form>

        {/* Back */}
        <div className="mt-6 text-center">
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
