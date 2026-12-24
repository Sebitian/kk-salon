import type { ChatMessageRow, ChatSessionRow, VisitorRow } from "@/lib/supabase/types"

export class AdminUnauthorizedError extends Error {
  constructor() {
    super("Unauthorized")
    this.name = "AdminUnauthorizedError"
  }
}

export type AdminChatsBundle = {
  sessions: ChatSessionRow[]
  visitors: VisitorRow[]
  firstBySession: Record<string, string>
  latestBySession: Record<string, string>
  messages?: ChatMessageRow[]
}

async function adminFetch(input: RequestInfo, init?: RequestInit): Promise<Response> {
  return fetch(input, {
    ...init,
    credentials: "same-origin",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  })
}

async function parseAdminResponse<T>(res: Response): Promise<T> {
  if (res.status === 401) throw new AdminUnauthorizedError()
  const data = (await res.json().catch(() => ({}))) as T & { error?: string }
  if (!res.ok) {
    throw new Error(data.error ?? `Request failed (${res.status})`)
  }
  return data
}

export async function fetchAdminMe(): Promise<{ authenticated: boolean; email?: string }> {
  const res = await adminFetch("/api/admin/auth/me")
  if (res.status === 401) return { authenticated: false }
  return parseAdminResponse(res)
}

export async function loginAdmin(email: string, password: string): Promise<{ email: string }> {
  const res = await adminFetch("/api/admin/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  })
  if (res.status === 401 || res.status === 403) {
    const data = (await res.json().catch(() => ({}))) as { error?: string }
    throw new Error(data.error ?? "Sign in failed.")
  }
  const data = await parseAdminResponse<{ authenticated: boolean; email: string }>(res)
  return { email: data.email }
}

export async function logoutAdmin(): Promise<void> {
  await adminFetch("/api/admin/auth/logout", { method: "POST" })
}

export async function fetchAdminChatsBundle(
  messageSessionIds?: string[],
): Promise<AdminChatsBundle> {
  const params = new URLSearchParams()
  if (messageSessionIds && messageSessionIds.length > 0) {
    params.set("sessionIds", messageSessionIds.join(","))
  }
  const qs = params.toString()
  const res = await adminFetch(`/api/admin/chats${qs ? `?${qs}` : ""}`)
  return parseAdminResponse<AdminChatsBundle>(res)
}

export async function upsertAdminVisitor(input: {
  id: string
  label?: string
  name: string | null
  email: string | null
  phone: string | null
  notes: string | null
}): Promise<VisitorRow> {
  const res = await adminFetch("/api/admin/visitors", {
    method: "POST",
    body: JSON.stringify(input),
  })
  const data = await parseAdminResponse<{ visitor: VisitorRow }>(res)
  return data.visitor
}