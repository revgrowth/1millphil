import { NextRequest, NextResponse } from "next/server"
import { createClient, createServiceClient } from "@/lib/supabase/server"

const FORBIDDEN = NextResponse.json(
  { error: "Access denied." },
  { status: 403 }
)

export async function GET(request: NextRequest) {
  const path = request.nextUrl.searchParams.get("path")

  if (!path || typeof path !== "string") {
    return FORBIDDEN
  }

  // Authenticate
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return FORBIDDEN
  }

  // Authorize: owner or admin
  const ownsVideo = path.startsWith(`${user.id}/`)

  if (!ownsVideo) {
    const admin = createServiceClient()
    const { data: profile } = await admin
      .from("profiles")
      .select("is_admin")
      .eq("id", user.id)
      .single()

    if (!profile?.is_admin) {
      return FORBIDDEN
    }
  }

  // Generate signed URL
  const admin = createServiceClient()
  const { data, error } = await admin.storage
    .from("videos")
    .createSignedUrl(path, 900)

  if (error || !data?.signedUrl) {
    return FORBIDDEN
  }

  return NextResponse.json({ url: data.signedUrl })
}
