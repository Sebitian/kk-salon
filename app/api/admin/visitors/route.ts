import { NextResponse } from "next/server"
import {
  ADMIN_JSON_HEADERS,
  adminUnauthorizedResponse,
  authenticateAdminRequest,
  withRefreshedAuthCookies,
} from "@/lib/supabase/admin-auth"
import { visitorLabelFromId } from "@/lib/supabase/visitor-label"
import { getSupabaseAdmin } from "@/lib/supabase/server-admin"
import type { VisitorRow } from "@/lib/supabase/types"
import { postHogIdentifyFromVisitorRecord } from "@/lib/analytics/posthog-server-identify"
import { parseVisitorProfileMetadata } from "@/lib/chatbot/visitor-profile-types"

export const dynamic = "force-dynamic"

type VisitorBody = {
  id?: string
  label?: string
  name?: string | null
  email?: string | null
  phone?: string | null
  notes?: string | null
}

export async function POST(request: Request) {
  const auth = await authenticateAdminRequest()
  if (!auth.ok) return adminUnauthorizedResponse()

  const supabase = getSupabaseAdmin()
  if (!supabase) {
    return NextResponse.json(
      { error: "Server data access is not configured." },
      { status: 503, headers: ADMIN_JSON_HEADERS },
    )
  }

  let body: VisitorBody
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400, headers: ADMIN_JSON_HEADERS },
    )
  }

  const id = body.id?.trim().slice(0, 256)
  if (!id) {
    return NextResponse.json(
      { error: "Visitor id is required." },
      { status: 400, headers: ADMIN_JSON_HEADERS },
    )
  }

  const now = new Date().toISOString()
  const label = body.label?.trim() || visitorLabelFromId(id)

  const { data: existing } = await supabase
    .from("visitors")
    .select("first_seen_at, label, metadata")
    .eq("id", id)
    .maybeSingle()

  const manualFields = new Set(
    parseVisitorProfileMetadata(
      (existing?.metadata as Record<string, unknown> | null) ?? null,
    ).manual_fields ?? [],
  )
  for (const field of ["name", "email", "phone", "notes"] as const) {
    const value = body[field]
    if (value !== undefined && value !== null && String(value).trim()) {
      manualFields.add(field)
    }
  }

  const metadata = {
  ...((existing?.metadata as Record<string, unknown> | null) ?? {}),
    manual_fields: [...manualFields],
  }

  const patch = {
    id,
    label: existing?.label || label,
    first_seen_at: existing?.first_seen_at || now,
    last_seen_at: now,
    name: body.name?.trim() || null,
    email: body.email?.trim() || null,
    phone: body.phone?.trim() || null,
    notes: body.notes?.trim() || null,
    metadata,
  }

  const { data, error } = await supabase
    .from("visitors")
    .upsert(patch, { onConflict: "id" })
    .select("*")
    .single()

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500, headers: ADMIN_JSON_HEADERS },
    )
  }

  const visitor = data as VisitorRow
  postHogIdentifyFromVisitorRecord({
    id: visitor.id,
    name: visitor.name,
    email: visitor.email,
    phone: visitor.phone,
    metadata: (visitor.metadata as Record<string, unknown> | null) ?? null,
  })

  const response = NextResponse.json({ visitor }, { headers: ADMIN_JSON_HEADERS })
  return withRefreshedAuthCookies(response, auth, request)
}