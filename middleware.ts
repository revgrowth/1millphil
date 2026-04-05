import { type NextRequest, NextResponse } from "next/server"
import { createMiddlewareClient } from "@/lib/supabase/middleware"

// ==========================================================================
// Rate Limiter
// In-memory store — works for single-instance dev. For production, replace
// with Upstash Redis (@upstash/ratelimit) or Vercel KV so limits are shared
// across serverless function instances and survive redeployments.
// ==========================================================================

type RateLimitEntry = { count: number; resetAt: number }
const rateLimitStore = new Map<string, RateLimitEntry>()

// Evict expired entries periodically to prevent memory leaks
let lastEvict = Date.now()
function evictExpired() {
  const now = Date.now()
  if (now - lastEvict < 60_000) return // evict at most once per minute
  lastEvict = now
  rateLimitStore.forEach((entry, key) => {
    if (now > entry.resetAt) rateLimitStore.delete(key)
  })
}

type RateLimitResult =
  | { limited: false }
  | { limited: true; retryAfterSeconds: number }

function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): RateLimitResult {
  evictExpired()
  const now = Date.now()
  const entry = rateLimitStore.get(key)

  if (!entry || now > entry.resetAt) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs })
    return { limited: false }
  }

  entry.count++

  if (entry.count > maxRequests) {
    const retryAfterSeconds = Math.ceil((entry.resetAt - now) / 1000)
    return { limited: true, retryAfterSeconds }
  }

  return { limited: false }
}

// ==========================================================================
// Constants
// ==========================================================================

const ONE_HOUR = 60 * 60 * 1000

const ALLOWED_ORIGINS = [
  "https://apply.1millphil.com",
  "http://localhost:3000",
]

const PUBLIC_ROUTES = [
  "/",
  "/login",
  "/register",
  "/reset-password",
  "/verify-email",
  "/auth/callback",
]

const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "X-XSS-Protection": "1; mode=block",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "Referrer-Policy": "strict-origin-when-cross-origin",
}

// ==========================================================================
// Helpers
// ==========================================================================

function isPublicRoute(pathname: string): boolean {
  return PUBLIC_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(route + "/")
  )
}

function getClientIp(request: NextRequest): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip") ??
    "unknown"
  )
}

function applySecurityHeaders(response: NextResponse, request: NextRequest): void {
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    response.headers.set(key, value)
  }

  // CORS
  const origin = request.headers.get("origin")
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    response.headers.set("Access-Control-Allow-Origin", origin)
    response.headers.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
    response.headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization")
    response.headers.set("Access-Control-Allow-Credentials", "true")
    response.headers.set("Access-Control-Max-Age", "86400")
  }
}

function rateLimitedResponse(
  retryAfterSeconds: number,
  request: NextRequest
): NextResponse {
  const response = NextResponse.json(
    { error: "Too many requests. Please try again later." },
    { status: 429 }
  )
  response.headers.set("Retry-After", String(retryAfterSeconds))
  applySecurityHeaders(response, request)
  return response
}

// ==========================================================================
// Middleware
// ==========================================================================

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Handle CORS preflight
  if (request.method === "OPTIONS") {
    const response = new NextResponse(null, { status: 204 })
    applySecurityHeaders(response, request)
    return response
  }

  // --- Rate limiting for API routes (before auth, for unauthenticated routes) ---
  if (pathname === "/api/verify-captcha") {
    const ip = getClientIp(request)
    const result = checkRateLimit(`captcha:${ip}`, 5, ONE_HOUR)
    if (result.limited) {
      console.warn(`[rate-limit] /api/verify-captcha — IP: ${ip}`)
      return rateLimitedResponse(result.retryAfterSeconds, request)
    }
  }

  // --- Auth session ---
  const { response, user } = await createMiddlewareClient(request)

  // Apply security headers to every response
  applySecurityHeaders(response, request)

  // --- Rate limiting for authenticated API routes ---
  if (user && pathname.startsWith("/api/")) {
    let result: RateLimitResult = { limited: false }

    if (pathname === "/api/process-submission") {
      result = checkRateLimit(`process:${user.id}`, 2, ONE_HOUR)
      if (result.limited) {
        console.warn(
          `[rate-limit] /api/process-submission — user: ${user.id}`
        )
      }
    } else if (pathname === "/api/video-url") {
      result = checkRateLimit(`video-url:${user.id}`, 30, ONE_HOUR)
      if (result.limited) {
        console.warn(`[rate-limit] /api/video-url — user: ${user.id}`)
      }
    } else if (pathname.startsWith("/api/admin/")) {
      result = checkRateLimit(`admin-api:${user.id}`, 100, ONE_HOUR)
      if (result.limited) {
        console.warn(
          `[rate-limit] ${pathname} — admin user: ${user.id}`
        )
      }
    }

    if (result.limited) {
      return rateLimitedResponse(result.retryAfterSeconds, request)
    }
  }

  // --- Public routes ---
  if (isPublicRoute(pathname)) {
    if (user && (pathname === "/login" || pathname === "/register")) {
      const redirect = NextResponse.redirect(
        new URL("/dashboard", request.url)
      )
      applySecurityHeaders(redirect, request)
      return redirect
    }
    return response
  }

  // --- Auth required ---
  if (!user) {
    const redirectUrl = new URL("/login", request.url)
    redirectUrl.searchParams.set("next", pathname)
    const redirect = NextResponse.redirect(redirectUrl)
    applySecurityHeaders(redirect, request)
    return redirect
  }

  // --- Admin routes ---
  if (pathname.startsWith("/admin")) {
    const isAdmin = user.user_metadata?.is_admin === true
    if (!isAdmin) {
      const redirect = NextResponse.redirect(
        new URL("/dashboard", request.url)
      )
      applySecurityHeaders(redirect, request)
      return redirect
    }
  }

  return response
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
}
