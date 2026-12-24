import { NextResponse } from "next/server"
import {
  ADMIN_JSON_HEADERS,
  adminUnauthorizedResponse,
  authenticateAdminRequest,
  withRefreshedAuthCookies,
} from "@/lib/supabase/admin-auth"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const auth = await authenticateAdminRequest()
  if (!auth.ok) return adminUnauthorizedResponse()

  const response = NextResponse.json(
    { authenticated: true, email: auth.email },
    { headers: ADMIN_JSON_HEADERS },
  )
  return withRefreshedAuthCookies(response, auth, request)
}