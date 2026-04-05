import { NextRequest, NextResponse } from "next/server"

// Rate limiting is handled by middleware (5 requests per IP per hour).

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const token = body?.token

  if (!token || typeof token !== "string") {
    return NextResponse.json(
      { success: false, error: "Missing captcha token." },
      { status: 400 }
    )
  }

  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret) {
    console.error("TURNSTILE_SECRET_KEY is not configured")
    return NextResponse.json(
      { success: false, error: "Server configuration error." },
      { status: 500 }
    )
  }

  const verifyResponse = await fetch(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: token }),
    }
  )

  const result = await verifyResponse.json()

  if (!result.success) {
    return NextResponse.json(
      { success: false, error: "Captcha verification failed." },
      { status: 400 }
    )
  }

  return NextResponse.json({ success: true })
}
