import { NextRequest, NextResponse } from "next/server"
import { createClient, createServiceClient } from "@/lib/supabase/server"
import { summarizeTranscript } from "@/lib/ai/summarize"

export const maxDuration = 60

export async function POST(request: NextRequest) {
  // Authenticate
  const authClient = createClient()
  const {
    data: { user },
  } = await authClient.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
  }

  const body = await request.json().catch(() => null)
  const submissionId = body?.submissionId

  if (!submissionId || typeof submissionId !== "string") {
    return NextResponse.json(
      { error: "Missing submissionId" },
      { status: 400 }
    )
  }

  const admin = createServiceClient()

  const { data: submission, error: fetchError } = await admin
    .from("submissions")
    .select("id, user_id, transcript, status")
    .eq("id", submissionId)
    .single()

  if (fetchError || !submission) {
    return NextResponse.json(
      { error: "Submission not found" },
      { status: 404 }
    )
  }

  if (submission.user_id !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  if (!submission.transcript) {
    return NextResponse.json(
      { error: "No transcript available to summarize." },
      { status: 400 }
    )
  }

  const geminiKey = process.env.GOOGLE_GEMINI_API_KEY
  if (!geminiKey) {
    return NextResponse.json(
      { error: "Summarization service not configured." },
      { status: 500 }
    )
  }

  // Update status to summarizing
  await admin
    .from("submissions")
    .update({ status: "summarizing" })
    .eq("id", submissionId)

  try {
    const result = await summarizeTranscript(submission.transcript, geminiKey)

    if ("error" in result) {
      console.error(
        `[${submissionId}] Retry summarization failed:`,
        result.error
      )
      // Revert to ready since transcript still exists
      await admin
        .from("submissions")
        .update({ status: "ready" })
        .eq("id", submissionId)
      return NextResponse.json({ error: result.error }, { status: 502 })
    }

    await admin
      .from("submissions")
      .update({
        ai_summary: result.summary,
        ai_themes: result.themes,
        ai_feasibility: result.feasibility,
        status: "ready",
      })
      .eq("id", submissionId)

    console.log(`[${submissionId}] Summary retry complete.`)
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error(`[${submissionId}] Retry summary error:`, err)
    await admin
      .from("submissions")
      .update({ status: "ready" })
      .eq("id", submissionId)
    return NextResponse.json(
      { error: "Unexpected error during summarization." },
      { status: 500 }
    )
  }
}
