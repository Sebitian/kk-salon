import { NextResponse } from "next/server"
import {
  ADMIN_JSON_HEADERS,
  adminUnauthorizedResponse,
  authenticateAdminRequest,
  withRefreshedAuthCookies,
} from "@/lib/supabase/admin-auth"
import { fetchAdminChatsBundle, parseSessionIdsParam } from "@/lib/supabase/admin-chats-data"
import { getSupabaseAdmin } from "@/lib/supabase/server-admin"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const auth = await authenticateAdminRequest()
  if (!auth.ok) return adminUnauthorizedResponse()

  const supabase = getSupabaseAdmin()
  if (!supabase) {
    return NextResponse.json(
      { error: "Server data access is not configured." },
      { status: 503, headers: ADMIN_JSON_HEADERS },
    )
  }

  const { searchParams } = new URL(request.url)
  const messageSessionIds = parseSessionIdsParam(searchParams.get("sessionIds"))

  try {
    const bundle = await fetchAdminChatsBundle(supabase, messageSessionIds)
    const response = NextResponse.json(bundle, { headers: ADMIN_JSON_HEADERS })
    return withRefreshedAuthCookies(response, auth, request)
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load chats."
    return NextResponse.json({ error: message }, { status: 500, headers: ADMIN_JSON_HEADERS })
  }
}