import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"
import type { User } from "@supabase/supabase-js"

export type MiddlewareResult = {
  response: NextResponse
  user: User | null
}

export async function createMiddlewareClient(
  request: NextRequest
): Promise<MiddlewareResult> {
  let response = NextResponse.next({
    request: { headers: request.headers },
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          response = NextResponse.next({
            request: { headers: request.headers },
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Refreshes the session token if needed and returns the current user.
  // IMPORTANT: Use getUser() not getSession() — getUser() validates with
  // the Supabase Auth server, getSession() only reads the local JWT.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  return { response, user }
}
