import { NextRequest, NextResponse } from "next/server"
import { createClient, createServiceClient } from "@/lib/supabase/server"
import { transcribeVideo } from "@/lib/ai/transcribe"
import { summarizeTranscript } from "@/lib/ai/summarize"

export const maxDuration = 300 // 5 minutes — requires Vercel Pro plan

export async function POST(request: NextRequest) {
  // Authenticate the caller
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

  // Use service client for all DB operations (bypasses RLS)
  const admin = createServiceClient()

  // Fetch and validate submission
  const { data: submission, error: fetchError } = await admin
    .from("submissions")
    .select("id, user_id, video_path, status")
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

  if (submission.status !== "processing") {
    return NextResponse.json(
      { error: "Submission is not in processing state" },
      { status: 400 }
    )
  }

  // Return immediately — pipeline runs for the remainder of the function
  // execution. Vercel keeps the function alive until maxDuration after the
  // response is sent. The client tracks progress via real-time subscription.
  const responsePromise = NextResponse.json({
    success: true,
    status: "transcribing",
  })

  // --- Pipeline ---
  try {
    // 1. Transcription
    await admin
      .from("submissions")
      .update({ status: "transcribing" })
      .eq("id", submissionId)

    // Get signed URL for the video (1 hour expiry for transcription)
    const { data: signedUrlData, error: urlError } = await admin.storage
      .from("videos")
      .createSignedUrl(submission.video_path, 3600)

    if (urlError || !signedUrlData?.signedUrl) {
      console.error(`[${submissionId}] Failed to create signed URL:`, urlError)
      await admin
        .from("submissions")
        .update({
          status: "error",
          error_message: "Failed to access video file.",
        })
        .eq("id", submissionId)
      return responsePromise
    }

    const assemblyKey = process.env.ASSEMBLYAI_API_KEY
    if (!assemblyKey) {
      console.error(`[${submissionId}] ASSEMBLYAI_API_KEY not configured`)
      await admin
        .from("submissions")
        .update({
          status: "error",
          error_message: "Transcription service not configured.",
        })
        .eq("id", submissionId)
      return responsePromise
    }

    console.log(`[${submissionId}] Starting transcription…`)
    const transcriptResult = await transcribeVideo(
      signedUrlData.signedUrl,
      assemblyKey
    )

    if ("error" in transcriptResult) {
      console.error(
        `[${submissionId}] Transcription failed:`,
        transcriptResult.error
      )
      await admin
        .from("submissions")
        .update({
          status: "error",
          error_message: transcriptResult.error,
        })
        .eq("id", submissionId)
      return responsePromise
    }

    // Save transcript
    await admin
      .from("submissions")
      .update({
        transcript: transcriptResult.text,
        status: "summarizing",
      })
      .eq("id", submissionId)

    console.log(
      `[${submissionId}] Transcription complete, starting summarization…`
    )

    // 2. Summarization
    const geminiKey = process.env.GOOGLE_GEMINI_API_KEY
    if (!geminiKey) {
      console.error(`[${submissionId}] GOOGLE_GEMINI_API_KEY not configured`)
      // Transcript is saved — mark as ready so it's not stuck
      await admin
        .from("submissions")
        .update({ status: "ready" })
        .eq("id", submissionId)
      return responsePromise
    }

    const summaryResult = await summarizeTranscript(
      transcriptResult.text,
      geminiKey
    )

    if ("error" in summaryResult) {
      console.error(
        `[${submissionId}] Summarization failed:`,
        summaryResult.error
      )
      // Transcript is saved — mark as ready, summary can be retried via
      // /api/retry-summary
      await admin
        .from("submissions")
        .update({ status: "ready" })
        .eq("id", submissionId)
      return responsePromise
    }

    // Save summary and mark as ready
    await admin
      .from("submissions")
      .update({
        ai_summary: summaryResult.summary,
        ai_themes: summaryResult.themes,
        ai_feasibility: summaryResult.feasibility,
        status: "ready",
      })
      .eq("id", submissionId)

    console.log(`[${submissionId}] Pipeline complete.`)
  } catch (err) {
    console.error(`[${submissionId}] Pipeline error:`, err)
    await admin
      .from("submissions")
      .update({
        status: "error",
        error_message: "An unexpected error occurred during processing.",
      })
      .eq("id", submissionId)
  }

  return responsePromise
}
