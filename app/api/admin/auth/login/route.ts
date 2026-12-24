import { NextResponse } from "next/server"
import {
  ADMIN_JSON_HEADERS,
  attachAuthCookies,
  createSupabaseAuthServerClient,
  isAdminAuthUser,
} from "@/lib/supabase/admin-auth"

export const dynamic = "force-dynamic"

type LoginBody = {
  email?: string
  password?: string
}

export async function POST(request: Request) {
  let body: LoginBody
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400, headers: ADMIN_JSON_HEADERS },
    )
  }

  const email = body.email?.trim()
  const password = body.password
  if (!email || !password) {
    return NextResponse.json(
      { error: "Email and password are required." },
      { status: 400, headers: ADMIN_JSON_HEADERS },
    )
  }

  try {
    const client = createSupabaseAuthServerClient()
    const { data, error } = await client.auth.signInWithPassword({ email, password })

    if (error || !data.session || !data.user) {
      return NextResponse.json(
        { error: error?.message ?? "Sign in failed." },
        { status: 401, headers: ADMIN_JSON_HEADERS },
      )
    }

    if (!isAdminAuthUser(data.user)) {
      return NextResponse.json(
        { error: "Admin access required." },
        { status: 403, headers: ADMIN_JSON_HEADERS },
      )
    }

    const response = NextResponse.json(
      { authenticated: true, email: data.user.email ?? email },
      { headers: ADMIN_JSON_HEADERS },
    )
    attachAuthCookies(
      response,
      {
        access: data.session.access_token,
        refresh: data.session.refresh_token,
      },
      request,
    )
    return response
  } catch {
    return NextResponse.json(
      { error: "Auth service is not configured." },
      { status: 503, headers: ADMIN_JSON_HEADERS },
    )
  }
}