"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Eye, EyeOff, Loader2, ArrowRight, AlertCircle, Mail } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { loginSchema, type LoginInput } from "@/lib/validations/auth"

type FieldErrors = Partial<Record<keyof LoginInput, string>>

export default function LoginPage() {
  const router = useRouter()

  const [form, setForm] = useState({ email: "", password: "" })
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [globalError, setGlobalError] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showEmailNotVerified, setShowEmailNotVerified] = useState(false)
  const [isResending, setIsResending] = useState(false)
  const [resendSuccess, setResendSuccess] = useState(false)

  const updateField = (field: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }))
    setGlobalError("")
    setShowEmailNotVerified(false)
    setResendSuccess(false)
  }

  const handleOAuth = async (provider: "google" | "facebook") => {
    if (provider === "facebook") return
    setGlobalError("")
    const supabase = createClient()
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    })
    if (error) setGlobalError(error.message)
  }

  const handleResendVerification = async () => {
    setIsResending(true)
    setGlobalError("")
    try {
      const supabase = createClient()
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: form.email,
      })
      if (error) {
        setGlobalError(error.message)
      } else {
        setResendSuccess(true)
      }
    } catch {
      setGlobalError("Failed to resend verification email.")
    } finally {
      setIsResending(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFieldErrors({})
    setGlobalError("")
    setShowEmailNotVerified(false)
    setResendSuccess(false)

    const result = loginSchema.safeParse(form)
    if (!result.success) {
      const errs: FieldErrors = {}
      for (const issue of result.error.issues) {
        const key = issue.path[0] as keyof LoginInput
        if (!errs[key]) errs[key] = issue.message
      }
      setFieldErrors(errs)
      return
    }

    setIsSubmitting(true)

    try {
      const supabase = createClient()
      const { data, error } = await supabase.auth.signInWithPassword({
        email: result.data.email,
        password: result.data.password,
      })

      if (error) {
        const msg = error.message.toLowerCase()

        if (msg.includes("email not confirmed")) {
          setShowEmailNotVerified(true)
          setGlobalError("Your email address has not been verified.")
          setIsSubmitting(false)
          return
        }

        if (msg.includes("invalid login credentials")) {
          setGlobalError(
            "Invalid email or password. Please check your credentials and try again."
          )
          setIsSubmitting(false)
          return
        }

        setGlobalError(error.message)
        setIsSubmitting(false)
        return
      }

      // Check if profile is complete
      const { data: profile } = await supabase
        .from("profiles")
        .select("profile_complete")
        .eq("id", data.user.id)
        .single()

      if (profile && !profile.profile_complete) {
        router.push("/complete-profile")
      } else {
        router.push("/dashboard")
      }
    } catch {
      setGlobalError("Something went wrong. Please try again.")
      setIsSubmitting(false)
    }
  }

  return (
    <div className="w-full max-w-md">
      {/* Logo / Header */}
      <div className="mb-8 text-center">
        <h1 className="font-accent text-3xl italic text-brand-white">
          1MillPhil
        </h1>
        <p className="mt-2 font-body text-sm text-brand-silver">
          Sign in to your account
        </p>
      </div>

      {/* Card */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-8 shadow-2xl backdrop-blur-xl">
        {/* OAuth Buttons */}
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => handleOAuth("google")}
            className="flex w-full items-center justify-center gap-3 rounded-xl border border-white/10 bg-white/[0.06] px-4 py-3 font-body text-sm font-medium text-brand-white transition-all hover:border-white/20 hover:bg-white/[0.1]"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24">
              <path
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
                fill="#4285F4"
              />
              <path
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                fill="#34A853"
              />
              <path
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                fill="#FBBC05"
              />
              <path
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                fill="#EA4335"
              />
            </svg>
            Continue with Google
          </button>

          <div className="group relative">
            <button
              type="button"
              disabled
              className="flex w-full cursor-not-allowed items-center justify-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 font-body text-sm font-medium text-brand-silver/50 transition-all"
            >
              <svg className="h-5 w-5 opacity-40" viewBox="0 0 24 24" fill="#1877F2">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
              Continue with Facebook
            </button>
            <div className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 rounded-lg bg-brand-charcoal px-3 py-1.5 text-xs text-brand-silver opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
              Coming soon
              <div className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 bg-brand-charcoal" />
            </div>
          </div>
        </div>

        {/* Divider */}
        <div className="my-6 flex items-center gap-4">
          <div className="h-px flex-1 bg-white/10" />
          <span className="font-body text-xs text-brand-silver/60">
            or sign in with email
          </span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        {/* Global Error */}
        {globalError && (
          <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-500/20 bg-red-500/10 p-3">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <div className="flex-1">
              <p className="font-body text-sm text-red-400">{globalError}</p>

              {/* Resend verification */}
              {showEmailNotVerified && (
                <div className="mt-2">
                  {resendSuccess ? (
                    <p className="font-body text-sm text-brand-emerald-teal">
                      Verification email sent! Check your inbox.
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={handleResendVerification}
                      disabled={isResending}
                      className="inline-flex items-center gap-1.5 font-body text-sm font-medium text-brand-emerald-teal transition-colors hover:text-brand-soft-aqua disabled:opacity-50"
                    >
                      {isResending ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Mail className="h-3.5 w-3.5" />
                      )}
                      Resend verification email
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Form */}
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
              value={form.email}
              onChange={(e) => updateField("email", e.target.value)}
              placeholder="you@example.com"
              className={`w-full rounded-xl border bg-white/[0.06] px-4 py-3 font-body text-sm text-brand-white placeholder-brand-silver/40 outline-none transition-all focus:ring-1 ${
                fieldErrors.email
                  ? "border-red-500/50 focus:border-red-500 focus:ring-red-500/30"
                  : "border-white/10 focus:border-brand-emerald-teal focus:ring-brand-emerald-teal/30"
              }`}
            />
            {fieldErrors.email && (
              <p className="mt-1 font-body text-xs text-red-400">
                {fieldErrors.email}
              </p>
            )}
          </div>

          {/* Password */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="password"
                className="font-body text-sm font-medium text-brand-silver"
              >
                Password
              </label>
              <Link
                href="/reset-password"
                className="font-body text-xs text-brand-emerald-teal transition-colors hover:text-brand-soft-aqua"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                value={form.password}
                onChange={(e) => updateField("password", e.target.value)}
                placeholder="••••••••"
                className={`w-full rounded-xl border bg-white/[0.06] px-4 py-3 pr-11 font-body text-sm text-brand-white placeholder-brand-silver/40 outline-none transition-all focus:ring-1 ${
                  fieldErrors.password
                    ? "border-red-500/50 focus:border-red-500 focus:ring-red-500/30"
                    : "border-white/10 focus:border-brand-emerald-teal focus:ring-brand-emerald-teal/30"
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-brand-silver/50 transition-colors hover:text-brand-silver"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="mt-1 font-body text-xs text-red-400">
                {fieldErrors.password}
              </p>
            )}
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="group flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-emerald-teal to-brand-soft-aqua px-4 py-3 font-heading text-sm font-semibold text-brand-charcoal shadow-lg shadow-brand-emerald-teal/20 transition-all hover:shadow-brand-emerald-teal/40 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                Sign In
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </>
            )}
          </button>
        </form>

        {/* Footer */}
        <p className="mt-6 text-center font-body text-sm text-brand-silver/60">
          Don&apos;t have an account?{" "}
          <Link
            href="/register"
            className="font-medium text-brand-emerald-teal transition-colors hover:text-brand-soft-aqua"
          >
            Register
          </Link>
        </p>
      </div>
    </div>
  )
}
