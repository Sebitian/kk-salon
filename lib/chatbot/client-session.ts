export const CHAT_CLIENT_SESSION_ID_KEY = "kossof-ai-chat-client-session-id"
export const CHAT_VISITOR_ID_KEY = "kossof-visitor-id"

function randomUuid(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === "x" ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

export function getOrCreateClientSessionId(): string {
  if (typeof window === "undefined") return ""
  try {
    const existing = sessionStorage.getItem(CHAT_CLIENT_SESSION_ID_KEY)
    if (existing) return existing
    const id = randomUuid()
    sessionStorage.setItem(CHAT_CLIENT_SESSION_ID_KEY, id)
    return id
  } catch {
    return randomUuid()
  }
}

export function resetClientSessionId(): string {
  const id = randomUuid()
  if (typeof window !== "undefined") {
    try {
      sessionStorage.setItem(CHAT_CLIENT_SESSION_ID_KEY, id)
    } catch {
      // ignore
    }
  }
  return id
}

/** Stable visitor id in `localStorage` (survives restarts); seeds from PostHog once if unset. */
export function getOrCreateVisitorId(posthogDistinctId?: string | null): string {
  if (typeof window === "undefined") {
    return posthogDistinctId?.trim() || "anonymous"
  }
  try {
    const existing = localStorage.getItem(CHAT_VISITOR_ID_KEY)
    if (existing) return existing
    const id = posthogDistinctId?.trim() || randomUuid()
    localStorage.setItem(CHAT_VISITOR_ID_KEY, id)
    return id
  } catch {
    return posthogDistinctId?.trim() || randomUuid()
  }
}