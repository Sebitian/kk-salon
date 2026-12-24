import type { SupabaseClient } from "@supabase/supabase-js"
import { getSupabaseAdmin, isSupabaseServerLoggingEnabled } from "./server-admin"
import { upsertVisitorFromChat } from "./visitors-server"

async function ensureChatSession(
  supabase: SupabaseClient,
  input: {
    clientSessionId: string
    visitorId: string
    pagePath: string
    userAgent: string | null
  },
): Promise<string | null> {
  const { data: existing, error: selectError } = await supabase
    .from("chat_sessions")
    .select("id")
    .eq("client_session_id", input.clientSessionId)
    .maybeSingle()

  if (selectError) throw selectError

  if (existing?.id) {
    const { error: updateError } = await supabase
      .from("chat_sessions")
      .update({
        visitor_id: input.visitorId,
        page_path: input.pagePath,
        user_agent: input.userAgent,
      })
      .eq("id", existing.id)
    if (updateError) throw updateError
    return existing.id
  }

  const now = new Date().toISOString()
  const { data: created, error: insertError } = await supabase
    .from("chat_sessions")
    .insert({
      client_session_id: input.clientSessionId,
      visitor_id: input.visitorId,
      page_path: input.pagePath,
      user_agent: input.userAgent,
      started_at: now,
      last_message_at: now,
      message_count: 0,
      clicked_book_now: false,
      metadata: {},
    })
    .select("id")
    .single()

  if (insertError) throw insertError
  return created?.id ?? null
}

async function insertChatMessage(
  supabase: SupabaseClient,
  sessionId: string,
  role: "user" | "assistant",
  content: string,
  model: string | null,
  latencyMs: number | null,
) {
  const { error } = await supabase.from("chat_messages").insert({
    session_id: sessionId,
    role,
    content,
    model,
    latency_ms: latencyMs,
  })
  if (error) throw error
}

export async function logChatUserTurn(input: {
  clientSessionId: string
  visitorId: string
  pagePath: string
  userAgent: string | null
  userContent: string
}): Promise<string | null> {
  if (!isSupabaseServerLoggingEnabled()) return null
  const supabase = getSupabaseAdmin()
  if (!supabase) return null

  try {
    await upsertVisitorFromChat(supabase, input.visitorId, input.userContent)
    const sessionId = await ensureChatSession(supabase, input)
    if (!sessionId) return null
    await insertChatMessage(supabase, sessionId, "user", input.userContent, null, null)
    return sessionId
  } catch (error) {
    console.warn("[chat] Failed to log user message to Supabase:", error)
    return null
  }
}

export async function logChatAssistantTurn(input: {
  sessionId: string
  content: string
  model: string
  latencyMs: number
}) {
  if (!isSupabaseServerLoggingEnabled()) return
  const supabase = getSupabaseAdmin()
  if (!supabase) return

  try {
    await insertChatMessage(
      supabase,
      input.sessionId,
      "assistant",
      input.content,
      input.model,
      input.latencyMs,
    )
  } catch (error) {
    console.warn("[chat] Failed to log assistant message to Supabase:", error)
  }
}

export async function markChatBookNowClicked(clientSessionId: string) {
  if (!isSupabaseServerLoggingEnabled()) return
  const supabase = getSupabaseAdmin()
  if (!supabase) return

  try {
    const { error } = await supabase
      .from("chat_sessions")
      .update({ clicked_book_now: true })
      .eq("client_session_id", clientSessionId)
    if (error) throw error
  } catch (error) {
    console.warn("[chat] Failed to mark book now click in Supabase:", error)
  }
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function isValidClientSessionId(value: string): boolean {
  return UUID_RE.test(value)
}