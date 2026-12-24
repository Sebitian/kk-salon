import { createClient, type User } from "@supabase/supabase-js"
import { cookies } from "next/headers"
import { NextResponse } from "next/server"

export const ACCESS_COOKIE = "kossof_admin_access"
export const REFRESH_COOKIE = "kossof_admin_refresh"

const ACCESS_MAX_AGE_SEC = 60 * 60
const REFRESH_MAX_AGE_SEC = 60 * 60 * 24 * 30

export function createSupabaseAuthServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim()
  if (!url || !key) {
    throw new Error("Supabase auth env vars are not configured.")
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export function isAdminAuthUser(user: User | null | undefined): boolean {
  return user?.app_metadata?.role === "admin"
}

export function isSecureCookieContext(request?: Request): boolean {
  if (request?.headers.get("x-forwarded-proto") === "https") return true
  if (process.env.VERCEL === "1") return true
  return process.env.NODE_ENV === "production"
}

function baseCookieOptions(request?: Request) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isSecureCookieContext(request),
    path: "/",
  }
}

export function attachAuthCookies(
  response: NextResponse,
  tokens: { access: string; refresh: string },
  request?: Request,
) {
  const opts = baseCookieOptions(request)
  response.cookies.set(ACCESS_COOKIE, tokens.access, {
    ...opts,
    maxAge: ACCESS_MAX_AGE_SEC,
  })
  response.cookies.set(REFRESH_COOKIE, tokens.refresh, {
    ...opts,
    maxAge: REFRESH_MAX_AGE_SEC,
  })
}

export function clearAuthCookies(response: NextResponse, request?: Request) {
  const opts = { ...baseCookieOptions(request), maxAge: 0 }
  response.cookies.set(ACCESS_COOKIE, "", opts)
  response.cookies.set(REFRESH_COOKIE, "", opts)
}

export type AdminAuthSuccess = {
  ok: true
  email: string
  user: User
  newTokens?: { access: string; refresh: string }
}

export type AdminAuthFailure = { ok: false }

export async function authenticateAdminRequest(): Promise<
  AdminAuthSuccess | AdminAuthFailure
> {
  const store = await cookies()
  const access = store.get(ACCESS_COOKIE)?.value
  const refresh = store.get(REFRESH_COOKIE)?.value

  if (!access && !refresh) return { ok: false }

  const client = createSupabaseAuthServerClient()

  if (access) {
    const { data, error } = await client.auth.getUser(access)
    if (!error && data.user && isAdminAuthUser(data.user)) {
      return { ok: true, email: data.user.email ?? "", user: data.user }
    }
  }

  if (refresh) {
    const { data, error } = await client.auth.refreshSession({ refresh_token: refresh })
    const session = data.session
    const user = data.user
    if (!error && session && user && isAdminAuthUser(user)) {
      return {
        ok: true,
        email: user.email ?? "",
        user,
        newTokens: {
          access: session.access_token,
          refresh: session.refresh_token,
        },
      }
    }
  }

  return { ok: false }
}

export function withRefreshedAuthCookies<T extends NextResponse>(
  response: T,
  auth: AdminAuthSuccess,
  request?: Request,
): T {
  if (auth.newTokens) {
    attachAuthCookies(response, auth.newTokens, request)
  }
  return response
}

export function adminUnauthorizedResponse(): NextResponse {
  return NextResponse.json(
    { authenticated: false, error: "Unauthorized" },
    { status: 401, headers: { "Cache-Control": "no-store" } },
  )
}

export const ADMIN_JSON_HEADERS = { "Cache-Control": "no-store" } as const