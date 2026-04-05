import { config } from "dotenv"
config({ path: ".env.local" })
import { createClient } from "@supabase/supabase-js"

const email = process.argv[2]

if (!email) {
  console.error("Usage: npx tsx scripts/set-admin.ts <user-email>")
  process.exit(1)
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local")
  process.exit(1)
}

const supabase = createClient(url, key)

async function main() {
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, is_admin")
    .eq("email", email)
    .single()

  if (error || !profile) {
    console.error(`User not found: ${email}`)
    process.exit(1)
  }

  if (profile.is_admin) {
    console.log(`${email} is already an admin.`)
    process.exit(0)
  }

  const { error: updateError } = await supabase
    .from("profiles")
    .update({ is_admin: true })
    .eq("id", profile.id)

  if (updateError) {
    console.error("Failed to update profile:", updateError.message)
    process.exit(1)
  }

  // Sync user_metadata for middleware checks
  const { error: authError } = await supabase.auth.admin.updateUserById(
    profile.id,
    { user_metadata: { is_admin: true } }
  )

  if (authError) {
    console.error("Warning: profile updated but auth metadata sync failed:", authError.message)
  }

  console.log(`Admin access granted to ${email} (user ID: ${profile.id})`)
}

main()
