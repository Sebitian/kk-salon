export type ChatSessionRow = {
  id: string
  client_session_id: string
  visitor_id: string | null
  page_path: string | null
  user_agent: string | null
  started_at: string
  last_message_at: string | null
  message_count: number
  clicked_book_now: boolean
  metadata: Record<string, unknown> | null
}

export type VisitorRow = {
  id: string
  label: string
  name: string | null
  email: string | null
  phone: string | null
  notes: string | null
  first_seen_at: string
  last_seen_at: string
  metadata: Record<string, unknown> | null
}

export type ChatMessageRow = {
  id: string
  session_id: string
  role: "user" | "assistant"
  content: string
  model: string | null
  latency_ms: number | null
  created_at: string
}