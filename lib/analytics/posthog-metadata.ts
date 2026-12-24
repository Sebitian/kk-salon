export type PostHogContextIds = {
  distinctId?: string
  sessionId?: string
}

const MAX_POSTHOG_ID_LEN = 128
const MAX_SEEN_DISTINCT_IDS = 32

export function sanitizePostHogId(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined
  const trimmed = value.trim()
  if (!trimmed || trimmed.length > MAX_POSTHOG_ID_LEN) return undefined
  return trimmed
}

export function mergePosthogIntoMetadata(
  existing: Record<string, unknown> | null | undefined,
  ids: PostHogContextIds,
): Record<string, unknown> {
  const base = { ...(existing ?? {}) }
  const distinctId = sanitizePostHogId(ids.distinctId)
  const sessionId = sanitizePostHogId(ids.sessionId)

  if (distinctId) {
    base.posthog_distinct_id = distinctId
    const prev = Array.isArray(base.posthog_distinct_ids)
      ? (base.posthog_distinct_ids as unknown[]).filter(
          (v): v is string => typeof v === "string" && v.trim().length > 0,
        )
      : []
    const seen = [...prev]
    if (!seen.includes(distinctId)) seen.push(distinctId)
    base.posthog_distinct_ids = seen.slice(-MAX_SEEN_DISTINCT_IDS)
  }
  if (sessionId) {
    base.posthog_session_id = sessionId
  }
  return base
}

export function latestPosthogDistinctIdFromMetadata(
  metadata: Record<string, unknown> | null | undefined,
): string | undefined {
  if (!metadata || typeof metadata !== "object") return undefined
  return sanitizePostHogId(metadata.posthog_distinct_id)
}