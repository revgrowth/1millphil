import { config } from "dotenv"
config({ path: ".env.local" })
import { createClient } from "@supabase/supabase-js"

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local")
  process.exit(1)
}

const supabase = createClient(url, key)

async function main() {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, created_at")
    .eq("is_admin", true)
    .order("created_at", { ascending: true })

  if (error) {
    console.error("Failed to query admins:", error.message)
    process.exit(1)
  }

  if (!data || data.length === 0) {
    console.log("No admin users found.")
    process.exit(0)
  }

  console.log(`\nAdmin users (${data.length}):\n`)
  for (const admin of data) {
    console.log(`  ${admin.full_name} <${admin.email}>  (ID: ${admin.id})`)
  }
  console.log()
}

main()
