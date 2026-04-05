import { NextRequest, NextResponse } from "next/server"
import { createClient, createServiceClient } from "@/lib/supabase/server"

export async function POST(request: NextRequest) {
  // Verify caller is authenticated admin
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
  }

  const admin = createServiceClient()

  // Check caller is admin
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

  if (!targetUserId || typeof targetUserId !== "string") {
    return NextResponse.json({ error: "Missing userId" }, { status: 400 })
  }

  // Prevent self-deletion
  if (targetUserId === user.id) {
    return NextResponse.json(
      { error: "Cannot delete your own account from the admin panel." },
      { status: 400 }
    )
  }

  try {
    // 1. List and delete videos from storage
    // Videos are stored under videos/{userId}/, possibly in subfolders
    const { data: folders } = await admin.storage
      .from("videos")
      .list(targetUserId)

    if (folders && folders.length > 0) {
      // Each entry might be a folder or file; list contents of each subfolder
      const allPaths: string[] = []
      for (const item of folders) {
        if (item.metadata) {
          // It's a file
          allPaths.push(`${targetUserId}/${item.name}`)
        } else {
          // It's a folder, list its contents
          const { data: subFiles } = await admin.storage
            .from("videos")
            .list(`${targetUserId}/${item.name}`)
          if (subFiles) {
            subFiles.forEach((f) =>
              allPaths.push(`${targetUserId}/${item.name}/${f.name}`)
            )
          }
        }
      }
      if (allPaths.length > 0) {
        await admin.storage.from("videos").remove(allPaths)
      }
    }

    // 2. Delete submission_activity for user's submissions
    const { data: submissions } = await admin
      .from("submissions")
      .select("id")
      .eq("user_id", targetUserId)

    if (submissions && submissions.length > 0) {
      const subIds = submissions.map((s) => s.id)
      await admin
        .from("submission_activity")
        .delete()
        .in("submission_id", subIds)
    }

    // 3. Delete submissions
    await admin.from("submissions").delete().eq("user_id", targetUserId)

    // 4. Delete profile
    await admin.from("profiles").delete().eq("id", targetUserId)

    // 5. Delete auth user
    const { error } = await admin.auth.admin.deleteUser(targetUserId)

    if (error) {
      return NextResponse.json(
        { error: "Failed to delete auth user." },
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
