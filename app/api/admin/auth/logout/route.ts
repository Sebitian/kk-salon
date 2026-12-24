import { NextResponse } from "next/server"
import { ADMIN_JSON_HEADERS, clearAuthCookies } from "@/lib/supabase/admin-auth"

export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  const response = NextResponse.json({ ok: true }, { headers: ADMIN_JSON_HEADERS })
  clearAuthCookies(response, request)
  return response
}