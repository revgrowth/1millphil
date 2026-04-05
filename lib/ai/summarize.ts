const GEMINI_PROMPT = (transcript: string) =>
  `You are reviewing a video submission for 1MillPhil, a nonprofit campaign that asks people: What would you do with $1 million to help the world?

The following is a transcript of someone's video answer. Provide your response as valid JSON only, no markdown, no code fences:

{"summary": "A 2-3 sentence executive summary of their idea", "themes": ["3-5 short theme phrases"], "feasibility": "One sentence on how actionable or scalable this idea appears"}

TRANSCRIPT:
${transcript}`

export async function summarizeTranscript(
  transcript: string,
  apiKey: string
): Promise<
  | { summary: string; themes: string[]; feasibility: string }
  | { error: string }
> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: GEMINI_PROMPT(transcript) }] }],
    }),
  })

  if (!res.ok) {
    const body = await res.text()
    return { error: `Gemini API failed (${res.status}): ${body}` }
  }

  const data = await res.json()

  // Extract text from Gemini response
  const rawText =
    data?.candidates?.[0]?.content?.parts?.[0]?.text ?? ""

  // Parse JSON — strip any accidental markdown fences
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim()

  try {
    const parsed = JSON.parse(cleaned)
    return {
      summary: parsed.summary || "",
      themes: Array.isArray(parsed.themes) ? parsed.themes : [],
      feasibility: parsed.feasibility || "",
    }
  } catch {
    return {
      error: `Failed to parse Gemini response: ${cleaned.slice(0, 200)}`,
    }
  }
}
