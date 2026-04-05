"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import {
  Loader2,
  AlertCircle,
  Eye,
  EyeOff,
  Save,
  Mail,
  KeyRound,
  Trash2,
  X,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { toast } from "@/components/ui/toast"
import {
  profileUpdateSchema,
  updatePasswordSchema,
  US_STATES,
  type ProfileUpdateInput,
  type UpdatePasswordInput,
} from "@/lib/validations/auth"
import type { Profile } from "@/types/database"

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

type ProfileErrors = Partial<Record<keyof ProfileUpdateInput, string>>
type PasswordErrors = Partial<Record<keyof UpdatePasswordInput, string>>

const inputClass = (hasError: boolean) =>
  `w-full rounded-xl border bg-white/[0.06] px-4 py-3 font-body text-sm text-brand-white placeholder-brand-silver/40 outline-none transition-all focus:ring-1 ${
    hasError
      ? "border-red-500/50 focus:border-red-500 focus:ring-red-500/30"
      : "border-white/10 focus:border-brand-emerald-teal focus:ring-brand-emerald-teal/30"
  }`

function SectionCard({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-6">
      <h2 className="mb-5 font-heading text-lg font-semibold text-brand-white">
        {title}
      </h2>
      {children}
    </div>
  )
}

export default function ProfilePage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [userId, setUserId] = useState("")
  const [email, setEmail] = useState("")
  const [isEmailProvider, setIsEmailProvider] = useState(false)

  // Profile form
  const [profile, setProfile] = useState({
    full_name: "",
    phone: "",
    address_line_1: "",
    address_line_2: "",
    city: "",
    state: "",
    zip: "",
  })
  const [profileErrors, setProfileErrors] = useState<ProfileErrors>({})
  const [savingProfile, setSavingProfile] = useState(false)

  // Email change
  const [newEmail, setNewEmail] = useState("")
  const [showEmailForm, setShowEmailForm] = useState(false)
  const [savingEmail, setSavingEmail] = useState(false)

  // Password change
  const [showPasswordForm, setShowPasswordForm] = useState(false)
  const [passwordForm, setPasswordForm] = useState({
    password: "",
    confirmPassword: "",
  })
  const [passwordErrors, setPasswordErrors] = useState<PasswordErrors>({})
  const [savingPassword, setSavingPassword] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  // Delete account
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState("")
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    async function load() {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      setUserId(user.id)
      setEmail(user.email ?? "")
      setIsEmailProvider(user.app_metadata?.provider === "email")

      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single()

      if (data) {
        setProfile({
          full_name: data.full_name,
          phone: data.phone ?? "",
          address_line_1: data.address_line_1 ?? "",
          address_line_2: data.address_line_2 ?? "",
          city: data.city ?? "",
          state: data.state ?? "",
          zip: data.zip ?? "",
        })
      }

      setLoading(false)
    }
    load()
  }, [])

  const updateProfileField = (
    field: keyof typeof profile,
    value: string
  ) => {
    setProfile((prev) => ({ ...prev, [field]: value }))
    setProfileErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  // --- Profile Save ---
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setProfileErrors({})

    const result = profileUpdateSchema.safeParse(profile)
    if (!result.success) {
      const errs: ProfileErrors = {}
      for (const issue of result.error.issues) {
        const key = issue.path[0] as keyof ProfileUpdateInput
        if (!errs[key]) errs[key] = issue.message
      }
      setProfileErrors(errs)
      return
    }

    setSavingProfile(true)
    const supabase = createClient()
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: result.data.full_name,
        phone: result.data.phone,
        address_line_1: result.data.address_line_1,
        address_line_2: result.data.address_line_2 || null,
        city: result.data.city,
        state: result.data.state,
        zip: result.data.zip,
      })
      .eq("id", userId)

    setSavingProfile(false)

    if (error) {
      toast(error.message, "error")
    } else {
      toast("Profile updated successfully.")
    }
  }

  // --- Email Change ---
  const handleChangeEmail = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newEmail.includes("@")) {
      toast("Please enter a valid email.", "error")
      return
    }
    setSavingEmail(true)
    const supabase = createClient()
    const { error } = await supabase.auth.updateUser({ email: newEmail })
    setSavingEmail(false)

    if (error) {
      toast(error.message, "error")
    } else {
      toast("Check your new email for a confirmation link.")
      setShowEmailForm(false)
      setNewEmail("")
    }
  }

  // --- Password Change ---
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPasswordErrors({})

    const result = updatePasswordSchema.safeParse(passwordForm)
    if (!result.success) {
      const errs: PasswordErrors = {}
      for (const issue of result.error.issues) {
        const key = issue.path[0] as keyof UpdatePasswordInput
        if (!errs[key]) errs[key] = issue.message
      }
      setPasswordErrors(errs)
      return
    }

    setSavingPassword(true)
    const supabase = createClient()
    const { error } = await supabase.auth.updateUser({
      password: result.data.password,
    })
    setSavingPassword(false)

    if (error) {
      toast(error.message, "error")
    } else {
      toast("Password updated successfully.")
      setShowPasswordForm(false)
      setPasswordForm({ password: "", confirmPassword: "" })
    }
  }

  // --- Delete Account ---
  const handleDeleteAccount = async () => {
    if (deleteConfirm !== "DELETE") return
    setDeleting(true)

    const res = await fetch("/api/delete-account", { method: "POST" })
    const data = await res.json()

    if (!res.ok) {
      toast(data.error || "Failed to delete account.", "error")
      setDeleting(false)
      return
    }

    const supabase = createClient()
    await supabase.auth.signOut()
    router.push("/")
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-emerald-teal" />
      </div>
    )
  }

  const passwordStrength = [
    { label: "8+ characters", met: passwordForm.password.length >= 8 },
    { label: "Contains number", met: /[0-9]/.test(passwordForm.password) },
    {
      label: "Special character",
      met: /[^a-zA-Z0-9]/.test(passwordForm.password),
    },
  ]

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="font-heading text-2xl font-bold text-brand-white">
        Profile Settings
      </h1>

      {/* ── Profile Information ── */}
      <SectionCard title="Profile Information">
        <form onSubmit={handleSaveProfile} className="space-y-4">
          {/* Full Name */}
          <div>
            <label htmlFor="full_name" className="mb-1.5 block font-body text-sm font-medium text-brand-silver">
              Full Name
            </label>
            <input
              id="full_name"
              type="text"
              value={profile.full_name}
              onChange={(e) => updateProfileField("full_name", e.target.value)}
              className={inputClass(!!profileErrors.full_name)}
            />
            {profileErrors.full_name && (
              <p className="mt-1 font-body text-xs text-red-400">{profileErrors.full_name}</p>
            )}
          </div>

          {/* Phone */}
          <div>
            <label htmlFor="phone" className="mb-1.5 block font-body text-sm font-medium text-brand-silver">
              Phone Number
            </label>
            <input
              id="phone"
              type="tel"
              value={profile.phone}
              onChange={(e) => updateProfileField("phone", e.target.value)}
              placeholder="(555) 123-4567"
              className={inputClass(!!profileErrors.phone)}
            />
            {profileErrors.phone && (
              <p className="mt-1 font-body text-xs text-red-400">{profileErrors.phone}</p>
            )}
          </div>

          {/* Address 1 */}
          <div>
            <label htmlFor="address_line_1" className="mb-1.5 block font-body text-sm font-medium text-brand-silver">
              Address Line 1
            </label>
            <input
              id="address_line_1"
              type="text"
              value={profile.address_line_1}
              onChange={(e) => updateProfileField("address_line_1", e.target.value)}
              placeholder="123 Main St"
              className={inputClass(!!profileErrors.address_line_1)}
            />
            {profileErrors.address_line_1 && (
              <p className="mt-1 font-body text-xs text-red-400">{profileErrors.address_line_1}</p>
            )}
          </div>

          {/* Address 2 */}
          <div>
            <label htmlFor="address_line_2" className="mb-1.5 block font-body text-sm font-medium text-brand-silver">
              Address Line 2 <span className="text-brand-silver/40">(optional)</span>
            </label>
            <input
              id="address_line_2"
              type="text"
              value={profile.address_line_2}
              onChange={(e) => updateProfileField("address_line_2", e.target.value)}
              placeholder="Apt 4B"
              className={inputClass(false)}
            />
          </div>

          {/* City + State */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="city" className="mb-1.5 block font-body text-sm font-medium text-brand-silver">
                City
              </label>
              <input
                id="city"
                type="text"
                value={profile.city}
                onChange={(e) => updateProfileField("city", e.target.value)}
                placeholder="New York"
                className={inputClass(!!profileErrors.city)}
              />
              {profileErrors.city && (
                <p className="mt-1 font-body text-xs text-red-400">{profileErrors.city}</p>
              )}
            </div>

            <div>
              <label htmlFor="state" className="mb-1.5 block font-body text-sm font-medium text-brand-silver">
                State
              </label>
              <select
                id="state"
                value={profile.state}
                onChange={(e) => updateProfileField("state", e.target.value)}
                className={`${inputClass(!!profileErrors.state)} ${
                  !profile.state ? "text-brand-silver/40" : ""
                } appearance-none bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2012%2012%22%3E%3Cpath%20fill%3D%22%23D2D4D6%22%20d%3D%22M6%208L1%203h10z%22%2F%3E%3C%2Fsvg%3E')] bg-[length:12px] bg-[right_12px_center] bg-no-repeat pr-9`}
              >
                <option value="" disabled>Select</option>
                {US_STATES.map((code) => (
                  <option key={code} value={code}>{STATE_NAMES[code]}</option>
                ))}
              </select>
              {profileErrors.state && (
                <p className="mt-1 font-body text-xs text-red-400">{profileErrors.state}</p>
              )}
            </div>
          </div>

          {/* ZIP */}
          <div>
            <label htmlFor="zip" className="mb-1.5 block font-body text-sm font-medium text-brand-silver">
              ZIP Code
            </label>
            <input
              id="zip"
              type="text"
              inputMode="numeric"
              maxLength={5}
              value={profile.zip}
              onChange={(e) => {
                const val = e.target.value.replace(/\D/g, "").slice(0, 5)
                updateProfileField("zip", val)
              }}
              placeholder="10001"
              className={`${inputClass(!!profileErrors.zip)} max-w-[140px]`}
            />
            {profileErrors.zip && (
              <p className="mt-1 font-body text-xs text-red-400">{profileErrors.zip}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-emerald-teal to-brand-soft-aqua px-5 py-2.5 font-heading text-sm font-semibold text-brand-charcoal shadow-lg shadow-brand-emerald-teal/20 transition-all hover:shadow-brand-emerald-teal/40 disabled:opacity-50"
          >
            {savingProfile ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save Changes
          </button>
        </form>
      </SectionCard>

      {/* ── Email ── */}
      <SectionCard title="Email Address">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-deep-blue/20">
            <Mail className="h-5 w-5 text-brand-deep-blue" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-body text-sm text-brand-white">{email}</p>
            <p className="font-body text-xs text-brand-silver/50">Current email</p>
          </div>
          {!showEmailForm && (
            <button
              onClick={() => setShowEmailForm(true)}
              className="shrink-0 rounded-xl border border-white/10 bg-white/[0.06] px-4 py-2 font-body text-sm text-brand-silver transition-all hover:border-white/20 hover:bg-white/[0.1] hover:text-brand-white"
            >
              Change Email
            </button>
          )}
        </div>

        {showEmailForm && (
          <form onSubmit={handleChangeEmail} className="mt-4 space-y-3">
            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="new@email.com"
              className={inputClass(false)}
            />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={savingEmail || !newEmail}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-emerald-teal to-brand-soft-aqua px-4 py-2 font-heading text-sm font-semibold text-brand-charcoal disabled:opacity-50"
              >
                {savingEmail && <Loader2 className="h-4 w-4 animate-spin" />}
                Confirm
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowEmailForm(false)
                  setNewEmail("")
                }}
                className="rounded-xl border border-white/10 px-4 py-2 font-body text-sm text-brand-silver hover:bg-white/[0.06]"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </SectionCard>

      {/* ── Password (email/password accounts only) ── */}
      {isEmailProvider && (
        <SectionCard title="Password">
          {!showPasswordForm ? (
            <button
              onClick={() => setShowPasswordForm(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-4 py-2.5 font-body text-sm text-brand-silver transition-all hover:border-white/20 hover:bg-white/[0.1] hover:text-brand-white"
            >
              <KeyRound className="h-4 w-4" />
              Change Password
            </button>
          ) : (
            <form onSubmit={handleChangePassword} className="space-y-4">
              {/* New Password */}
              <div>
                <label htmlFor="new-password" className="mb-1.5 block font-body text-sm font-medium text-brand-silver">
                  New Password
                </label>
                <div className="relative">
                  <input
                    id="new-password"
                    type={showPassword ? "text" : "password"}
                    value={passwordForm.password}
                    onChange={(e) => {
                      setPasswordForm((p) => ({ ...p, password: e.target.value }))
                      setPasswordErrors((p) => ({ ...p, password: undefined }))
                    }}
                    placeholder="••••••••"
                    className={`${inputClass(!!passwordErrors.password)} pr-11`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-brand-silver/50 hover:text-brand-silver"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {passwordErrors.password && (
                  <p className="mt-1 font-body text-xs text-red-400">{passwordErrors.password}</p>
                )}
                {passwordForm.password.length > 0 && (
                  <div className="mt-2 flex gap-3">
                    {passwordStrength.map((c) => (
                      <span
                        key={c.label}
                        className={`font-body text-[11px] ${c.met ? "text-brand-emerald-teal" : "text-brand-silver/40"}`}
                      >
                        {c.met ? "✓" : "○"} {c.label}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Confirm */}
              <div>
                <label htmlFor="confirm-new-password" className="mb-1.5 block font-body text-sm font-medium text-brand-silver">
                  Confirm New Password
                </label>
                <div className="relative">
                  <input
                    id="confirm-new-password"
                    type={showConfirm ? "text" : "password"}
                    value={passwordForm.confirmPassword}
                    onChange={(e) => {
                      setPasswordForm((p) => ({ ...p, confirmPassword: e.target.value }))
                      setPasswordErrors((p) => ({ ...p, confirmPassword: undefined }))
                    }}
                    placeholder="••••••••"
                    className={`${inputClass(!!passwordErrors.confirmPassword)} pr-11`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-brand-silver/50 hover:text-brand-silver"
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {passwordErrors.confirmPassword && (
                  <p className="mt-1 font-body text-xs text-red-400">{passwordErrors.confirmPassword}</p>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-emerald-teal to-brand-soft-aqua px-5 py-2.5 font-heading text-sm font-semibold text-brand-charcoal disabled:opacity-50"
                >
                  {savingPassword && <Loader2 className="h-4 w-4 animate-spin" />}
                  Update Password
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowPasswordForm(false)
                    setPasswordForm({ password: "", confirmPassword: "" })
                    setPasswordErrors({})
                  }}
                  className="rounded-xl border border-white/10 px-4 py-2.5 font-body text-sm text-brand-silver hover:bg-white/[0.06]"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </SectionCard>
      )}

      {/* ── Danger Zone ── */}
      <div className="rounded-2xl border border-red-500/20 bg-red-500/[0.03] p-6">
        <h2 className="mb-2 font-heading text-lg font-semibold text-red-400">
          Danger Zone
        </h2>
        <p className="mb-4 font-body text-sm text-brand-silver/60">
          Permanently delete your account and all associated data.
        </p>
        <button
          onClick={() => setShowDeleteModal(true)}
          className="inline-flex items-center gap-2 rounded-xl border border-red-500/30 px-4 py-2.5 font-body text-sm font-medium text-red-400 transition-all hover:border-red-500/50 hover:bg-red-500/10"
        >
          <Trash2 className="h-4 w-4" />
          Delete Account
        </button>
      </div>

      {/* ── Delete Confirmation Modal ── */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-brand-charcoal p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-red-400" />
                <h3 className="font-heading text-lg font-semibold text-brand-white">
                  Delete Account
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
              This will permanently delete your account, all submissions, and all
              videos. <strong className="text-red-400">This cannot be undone.</strong>
            </p>

            <div className="mt-4">
              <label className="mb-1.5 block font-body text-sm text-brand-silver/60">
                Type <strong className="text-brand-white">DELETE</strong> to confirm
              </label>
              <input
                type="text"
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                placeholder="DELETE"
                className={inputClass(false)}
              />
            </div>

            <div className="mt-5 flex gap-2">
              <button
                onClick={handleDeleteAccount}
                disabled={deleteConfirm !== "DELETE" || deleting}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 font-heading text-sm font-semibold text-white transition-all hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deleting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
                {deleting ? "Deleting…" : "Delete My Account"}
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
    </div>
  )
}
