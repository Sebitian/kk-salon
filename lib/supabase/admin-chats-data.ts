import type { SupabaseClient } from "@supabase/supabase-js"
import type { ChatMessageRow, ChatSessionRow, VisitorRow } from "@/lib/supabase/types"

const SESSION_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function parseSessionIdsParam(raw: string | null): string[] {
  if (!raw) return []
  return [...new Set(raw.split(",").map((s) => s.trim()).filter((id) => SESSION_UUID_RE.test(id)))]
}

export async function fetchAdminChatsBundle(
  supabase: SupabaseClient,
  messageSessionIds: string[],
): Promise<{
  sessions: ChatSessionRow[]
  visitors: VisitorRow[]
  firstBySession: Record<string, string>
  latestBySession: Record<string, string>
  messages?: ChatMessageRow[]
}> {
  const { data: sessionData, error: sessionError } = await supabase
    .from("chat_sessions")
    .select("*")
    .order("last_message_at", { ascending: false, nullsFirst: false })
    .limit(200)

  if (sessionError) throw sessionError

  const sessions = (sessionData ?? []) as ChatSessionRow[]
  const allSessionIds = sessions.map((s) => s.id)

  const visitorIds = [
    ...new Set(
      sessions.map((s) => s.visitor_id?.trim()).filter((id): id is string => Boolean(id)),
    ),
  ]

  let visitors: VisitorRow[] = []
  if (visitorIds.length > 0) {
    const { data: visitorData, error: visitorError } = await supabase
      .from("visitors")
      .select("*")
      .in("id", visitorIds)
    if (visitorError) throw visitorError
    visitors = (visitorData ?? []) as VisitorRow[]
  }

  const firstBySession: Record<string, string> = {}
  const latestBySession: Record<string, string> = {}

  if (allSessionIds.length > 0) {
    const { data: userMessages, error: userMsgError } = await supabase
      .from("chat_messages")
      .select("session_id, content, created_at")
      .eq("role", "user")
      .in("session_id", allSessionIds)
      .order("created_at", { ascending: true })

    if (userMsgError) throw userMsgError

    for (const row of userMessages ?? []) {
      const sid = row.session_id as string
      const content = (row.content as string)?.trim()
      if (!content) continue
      if (!firstBySession[sid]) firstBySession[sid] = content
      latestBySession[sid] = content
    }
  }

  let messages: ChatMessageRow[] | undefined
  if (messageSessionIds.length > 0) {
    const { data: messageData, error: messageError } = await supabase
      .from("chat_messages")
      .select("*")
      .in("session_id", messageSessionIds)
      .order("created_at", { ascending: true })
    if (messageError) throw messageError
    messages = (messageData ?? []) as ChatMessageRow[]
  }

  return { sessions, visitors, firstBySession, latestBySession, messages }
}