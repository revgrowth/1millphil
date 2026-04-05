import { NextRequest, NextResponse } from "next/server"
import { createClient, createServiceClient } from "@/lib/supabase/server"

export async function POST(request: NextRequest) {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
  }

  const admin = createServiceClient()

  const { data: callerProfile } = await admin
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .single()

  if (!callerProfile?.is_admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const body = await request.json().catch(() => null)
  const targetUserId = body?.userId
  const isAdmin = body?.isAdmin

  if (!targetUserId || typeof targetUserId !== "string" || typeof isAdmin !== "boolean") {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 })
  }

  // Prevent removing own admin status
  if (targetUserId === user.id && !isAdmin) {
    return NextResponse.json(
      { error: "Cannot remove your own admin status." },
      { status: 400 }
    )
  }

  // Update profiles table
  const { error: profileError } = await admin
    .from("profiles")
    .update({ is_admin: isAdmin })
    .eq("id", targetUserId)

  if (profileError) {
    return NextResponse.json({ error: profileError.message }, { status: 500 })
  }

  // Sync user_metadata.is_admin for middleware checks
  const { error: authError } = await admin.auth.admin.updateUserById(
    targetUserId,
    { user_metadata: { is_admin: isAdmin } }
  )

  if (authError) {
    // Revert profile change
    await admin
      .from("profiles")
      .update({ is_admin: !isAdmin })
      .eq("id", targetUserId)
    return NextResponse.json({ error: authError.message }, { status: 500 })
  }

  return NextResponse.json({ success: true, isAdmin })
}
