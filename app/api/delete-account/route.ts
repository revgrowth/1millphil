import { NextResponse } from "next/server"
import { createClient, createServiceClient } from "@/lib/supabase/server"

export async function POST() {
  // Verify the requesting user is authenticated
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json(
      { error: "Not authenticated" },
      { status: 401 }
    )
  }

  const admin = createServiceClient()
  const userId = user.id

  try {
    // 1. Delete user's videos from Storage
    const { data: files } = await admin.storage
      .from("videos")
      .list(userId)

    if (files && files.length > 0) {
      const paths = files.map((f) => `${userId}/${f.name}`)
      await admin.storage.from("videos").remove(paths)
    }

    // 2. Delete submission_activity for user's submissions
    const { data: submissions } = await admin
      .from("submissions")
      .select("id")
      .eq("user_id", userId)

    if (submissions && submissions.length > 0) {
      const subIds = submissions.map((s) => s.id)
      await admin
        .from("submission_activity")
        .delete()
        .in("submission_id", subIds)
    }

    // 3. Delete submissions
    await admin.from("submissions").delete().eq("user_id", userId)

    // 4. Delete profile
    await admin.from("profiles").delete().eq("id", userId)

    // 5. Delete auth user
    const { error } = await admin.auth.admin.deleteUser(userId)

    if (error) {
      return NextResponse.json(
        { error: "Failed to delete account." },
        { status: 500 }
      )
    }

    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    )
  }
}
