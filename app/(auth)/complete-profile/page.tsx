"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Loader2, AlertCircle, UserCircle, ArrowRight } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import {
  completeProfileSchema,
  US_STATES,
  type CompleteProfileInput,
} from "@/lib/validations/auth"

type FieldErrors = Partial<Record<keyof CompleteProfileInput, string>>

const STATE_NAMES: Record<string, string> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California",
  CO: "Colorado", CT: "Connecticut", DE: "Delaware", DC: "District of Columbia",
  FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois",
  IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana",
  ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan",
  MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana",
  NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey",
  NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota",
  OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania",
  RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota",
  TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia",
  WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
}

export default function CompleteProfilePage() {
  const router = useRouter()

  const [userId, setUserId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({
    phone: "",
    address_line_1: "",
    address_line_2: "",
    city: "",
    state: "",
    zip: "",
  })
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [globalError, setGlobalError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) {
        router.push("/login")
        return
      }

      // If profile is already complete, redirect to dashboard
      supabase
        .from("profiles")
        .select("profile_complete")
        .eq("id", user.id)
        .single()
        .then(({ data: profile }) => {
          if (profile?.profile_complete) {
            router.push("/dashboard")
            return
          }
          setUserId(user.id)
          setLoading(false)
        })
    })
  }, [router])

  const updateField = (field: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }))
    setGlobalError("")
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFieldErrors({})
    setGlobalError("")

    const result = completeProfileSchema.safeParse(form)
    if (!result.success) {
      const errs: FieldErrors = {}
      for (const issue of result.error.issues) {
        const key = issue.path[0] as keyof CompleteProfileInput
        if (!errs[key]) errs[key] = issue.message
      }
      setFieldErrors(errs)
      return
    }

    if (!userId) return

    setIsSubmitting(true)

    try {
      const supabase = createClient()
      const { error } = await supabase
        .from("profiles")
        .update({
          phone: result.data.phone,
          address_line_1: result.data.address_line_1,
          address_line_2: result.data.address_line_2 || null,
          city: result.data.city,
          state: result.data.state,
          zip: result.data.zip,
          profile_complete: true,
        })
        .eq("id", userId)

      if (error) {
        setGlobalError(error.message)
        setIsSubmitting(false)
        return
      }

      router.push("/dashboard")
    } catch {
      setGlobalError("Something went wrong. Please try again.")
      setIsSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex w-full max-w-md items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-brand-emerald-teal" />
      </div>
    )
  }

  const inputClasses = (field: keyof CompleteProfileInput) =>
    `w-full rounded-xl border bg-white/[0.06] px-4 py-3 font-body text-sm text-brand-white placeholder-brand-silver/40 outline-none transition-all focus:ring-1 ${
      fieldErrors[field]
        ? "border-red-500/50 focus:border-red-500 focus:ring-red-500/30"
        : "border-white/10 focus:border-brand-emerald-teal focus:ring-brand-emerald-teal/30"
    }`

  return (
    <div className="w-full max-w-lg">
      {/* Header */}
      <div className="mb-8 text-center">
        <h1 className="font-accent text-3xl italic text-brand-white">
          1MillPhil
        </h1>
        <p className="mt-2 font-body text-sm text-brand-silver">
          Complete your profile to continue
        </p>
      </div>

      {/* Card */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-8 shadow-2xl backdrop-blur-xl">
        {/* Icon */}
        <div className="mb-6 flex justify-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-emerald-teal/10">
            <UserCircle className="h-7 w-7 text-brand-emerald-teal" />
          </div>
        </div>

        <p className="mb-6 text-center font-body text-sm text-brand-silver">
          We need a few more details to set up your account.
        </p>

        {/* Error */}
        {globalError && (
          <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-500/20 bg-red-500/10 p-3">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <p className="font-body text-sm text-red-400">{globalError}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Phone */}
          <div>
            <label
              htmlFor="phone"
              className="mb-1.5 block font-body text-sm font-medium text-brand-silver"
            >
              Phone Number
            </label>
            <input
              id="phone"
              type="tel"
              value={form.phone}
              onChange={(e) => updateField("phone", e.target.value)}
              placeholder="(555) 123-4567"
              className={inputClasses("phone")}
            />
            {fieldErrors.phone && (
              <p className="mt-1 font-body text-xs text-red-400">
                {fieldErrors.phone}
              </p>
            )}
          </div>

          {/* Address Line 1 */}
          <div>
            <label
              htmlFor="address_line_1"
              className="mb-1.5 block font-body text-sm font-medium text-brand-silver"
            >
              Address Line 1
            </label>
            <input
              id="address_line_1"
              type="text"
              value={form.address_line_1}
              onChange={(e) => updateField("address_line_1", e.target.value)}
              placeholder="123 Main St"
              className={inputClasses("address_line_1")}
            />
            {fieldErrors.address_line_1 && (
              <p className="mt-1 font-body text-xs text-red-400">
                {fieldErrors.address_line_1}
              </p>
            )}
          </div>

          {/* Address Line 2 */}
          <div>
            <label
              htmlFor="address_line_2"
              className="mb-1.5 block font-body text-sm font-medium text-brand-silver"
            >
              Address Line 2{" "}
              <span className="text-brand-silver/40">(optional)</span>
            </label>
            <input
              id="address_line_2"
              type="text"
              value={form.address_line_2}
              onChange={(e) => updateField("address_line_2", e.target.value)}
              placeholder="Apt 4B"
              className={inputClasses("address_line_2")}
            />
          </div>

          {/* City + State row */}
          <div className="grid grid-cols-2 gap-4">
            {/* City */}
            <div>
              <label
                htmlFor="city"
                className="mb-1.5 block font-body text-sm font-medium text-brand-silver"
              >
                City
              </label>
              <input
                id="city"
                type="text"
                value={form.city}
                onChange={(e) => updateField("city", e.target.value)}
                placeholder="New York"
                className={inputClasses("city")}
              />
              {fieldErrors.city && (
                <p className="mt-1 font-body text-xs text-red-400">
                  {fieldErrors.city}
                </p>
              )}
            </div>

            {/* State */}
            <div>
              <label
                htmlFor="state"
                className="mb-1.5 block font-body text-sm font-medium text-brand-silver"
              >
                State
              </label>
              <select
                id="state"
                value={form.state}
                onChange={(e) => updateField("state", e.target.value)}
                className={`${inputClasses("state")} ${
                  !form.state ? "text-brand-silver/40" : ""
                } appearance-none bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2012%2012%22%3E%3Cpath%20fill%3D%22%23D2D4D6%22%20d%3D%22M6%208L1%203h10z%22%2F%3E%3C%2Fsvg%3E')] bg-[length:12px] bg-[right_12px_center] bg-no-repeat pr-9`}
              >
                <option value="" disabled>
                  Select
                </option>
                {US_STATES.map((code) => (
                  <option key={code} value={code}>
                    {STATE_NAMES[code]}
                  </option>
                ))}
              </select>
              {fieldErrors.state && (
                <p className="mt-1 font-body text-xs text-red-400">
                  {fieldErrors.state}
                </p>
              )}
            </div>
          </div>

          {/* ZIP */}
          <div>
            <label
              htmlFor="zip"
              className="mb-1.5 block font-body text-sm font-medium text-brand-silver"
            >
              ZIP Code
            </label>
            <input
              id="zip"
              type="text"
              inputMode="numeric"
              maxLength={5}
              value={form.zip}
              onChange={(e) => {
                const val = e.target.value.replace(/\D/g, "").slice(0, 5)
                updateField("zip", val)
              }}
              placeholder="10001"
              className={`${inputClasses("zip")} max-w-[140px]`}
            />
            {fieldErrors.zip && (
              <p className="mt-1 font-body text-xs text-red-400">
                {fieldErrors.zip}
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
                Continue to Dashboard
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  )
}
