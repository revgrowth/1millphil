const ASSEMBLYAI_BASE = "https://api.assemblyai.com/v2"
const POLL_INTERVAL_MS = 5_000
const MAX_POLL_ATTEMPTS = 60 // 5 minutes at 5s intervals

export async function transcribeVideo(
  audioUrl: string,
  apiKey: string
): Promise<{ text: string } | { error: string }> {
  // Start transcription
  const startRes = await fetch(`${ASSEMBLYAI_BASE}/transcript`, {
    method: "POST",
    headers: {
      Authorization: apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ audio_url: audioUrl }),
  })

  if (!startRes.ok) {
    const body = await startRes.text()
    return { error: `AssemblyAI start failed (${startRes.status}): ${body}` }
  }

  const { id: transcriptId } = await startRes.json()

  // Poll for completion
  for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS))

    const pollRes = await fetch(
      `${ASSEMBLYAI_BASE}/transcript/${transcriptId}`,
      { headers: { Authorization: apiKey } }
    )

    if (!pollRes.ok) {
      continue // Retry on transient failures
    }

    const data = await pollRes.json()

    if (data.status === "completed") {
      return { text: data.text || "" }
    }

    if (data.status === "error") {
      return { error: `AssemblyAI error: ${data.error || "Unknown error"}` }
    }

    // Still "queued" or "processing" — keep polling
  }

  return { error: "Transcription timed out after 5 minutes." }
}
