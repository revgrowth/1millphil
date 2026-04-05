"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, Loader2, AlertCircle, KeyRound, CheckCircle } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { updatePasswordSchema, type UpdatePasswordInput } from "@/lib/validations/auth"

type FieldErrors = Partial<Record<keyof UpdatePasswordInput, string>>

export default function UpdatePasswordPage() {
  const router = useRouter()

  const [form, setForm] = useState({ password: "", confirmPassword: "" })
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [globalError, setGlobalError] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)

  const updateField = (field: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }))
    setGlobalError("")
  }

  const strengthChecks = [
    { label: "8+ characters", met: form.password.length >= 8 },
    { label: "Contains number", met: /[0-9]/.test(form.password) },
    { label: "Special character", met: /[^a-zA-Z0-9]/.test(form.password) },
  ]

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFieldErrors({})
    setGlobalError("")

    const result = updatePasswordSchema.safeParse(form)
    if (!result.success) {
      const errs: FieldErrors = {}
      for (const issue of result.error.issues) {
        const key = issue.path[0] as keyof UpdatePasswordInput
        if (!errs[key]) errs[key] = issue.message
      }
      setFieldErrors(errs)
      return
    }

    setIsSubmitting(true)

    try {
      const supabase = createClient()
      const { error } = await supabase.auth.updateUser({
        password: result.data.password,
      })

      if (error) {
        setGlobalError(error.message)
        setIsSubmitting(false)
        return
      }

      setSuccess(true)
      setTimeout(() => router.push("/login"), 2000)
    } catch {
      setGlobalError("Something went wrong. Please try again.")
      setIsSubmitting(false)
    }
  }

  if (success) {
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
              Password updated
            </h2>
            <p className="mt-3 font-body text-sm text-brand-silver">
              Redirecting you to sign in...
            </p>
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
          Set your new password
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

        {/* Error */}
        {globalError && (
          <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-500/20 bg-red-500/10 p-3">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <p className="font-body text-sm text-red-400">{globalError}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* New Password */}
          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block font-body text-sm font-medium text-brand-silver"
            >
              New Password
            </label>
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
            {form.password.length > 0 && (
              <div className="mt-2 flex gap-3">
                {strengthChecks.map((check) => (
                  <span
                    key={check.label}
                    className={`font-body text-[11px] transition-colors ${
                      check.met
                        ? "text-brand-emerald-teal"
                        : "text-brand-silver/40"
                    }`}
                  >
                    {check.met ? "✓" : "○"} {check.label}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Confirm Password */}
          <div>
            <label
              htmlFor="confirmPassword"
              className="mb-1.5 block font-body text-sm font-medium text-brand-silver"
            >
              Confirm New Password
            </label>
            <div className="relative">
              <input
                id="confirmPassword"
                type={showConfirm ? "text" : "password"}
                value={form.confirmPassword}
                onChange={(e) => updateField("confirmPassword", e.target.value)}
                placeholder="••••••••"
                className={`w-full rounded-xl border bg-white/[0.06] px-4 py-3 pr-11 font-body text-sm text-brand-white placeholder-brand-silver/40 outline-none transition-all focus:ring-1 ${
                  fieldErrors.confirmPassword
                    ? "border-red-500/50 focus:border-red-500 focus:ring-red-500/30"
                    : "border-white/10 focus:border-brand-emerald-teal focus:ring-brand-emerald-teal/30"
                }`}
              />
              <button
                type="button"
                onClick={() => setShowConfirm(!showConfirm)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-brand-silver/50 transition-colors hover:text-brand-silver"
              >
                {showConfirm ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {fieldErrors.confirmPassword && (
              <p className="mt-1 font-body text-xs text-red-400">
                {fieldErrors.confirmPassword}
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
              "Update Password"
            )}
          </button>
        </form>
      </div>
    </div>
  )
}
