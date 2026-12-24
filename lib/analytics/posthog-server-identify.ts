import { parseVisitorProfileMetadata } from "@/lib/chatbot/visitor-profile-types"
import { latestPosthogDistinctIdFromMetadata } from "@/lib/analytics/posthog-metadata"

export const POSTHOG_PERSONS_UI_BASE =
  "https://us.posthog.com/project/619900/persons?search="

export function posthogPersonsSearchUrl(input: {
  email?: string | null
  posthogDistinctId?: string | null
}): string | null {
  const q = input.email?.trim() || input.posthogDistinctId?.trim()
  if (!q) return null
  return `${POSTHOG_PERSONS_UI_BASE}${encodeURIComponent(q)}`
}

export function canonicalPostHogDistinctId(visitor: {
  id: string
  email?: string | null
  phone?: string | null
}): string {
  const email = visitor.email?.trim().toLowerCase()
  if (email) return email
  const phone = visitor.phone?.trim()
  if (phone) return phone
  return visitor.id
}

export function isVisitorIdentifiedForPostHog(visitor: {
  name?: string | null
  email?: string | null
  phone?: string | null
}): boolean {
  return Boolean(
    visitor.name?.trim() || visitor.email?.trim() || visitor.phone?.trim(),
  )
}

function compactSet(properties: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(properties)) {
    if (value === undefined || value === null) continue
    if (typeof value === "string" && !value.trim()) continue
    if (Array.isArray(value) && value.length === 0) continue
    out[key] = value
  }
  return out
}

function postHogCaptureHost(): string | null {
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim()
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim()
  if (!token || !host) return null
  return host.replace(/\/$/, "")
}

/** Fire-and-forget `$identify` to stitch anonymous PostHog history to a known person. */
export function capturePostHogIdentify(input: {
  distinctId: string
  anonDistinctId?: string
  set?: Record<string, unknown>
}): void {
  const apiKey = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim()
  const host = postHogCaptureHost()
  if (!apiKey || !host) return

  const distinctId = input.distinctId.trim().slice(0, 256)
  if (!distinctId) return

  const properties: Record<string, unknown> = {}
  const anon = input.anonDistinctId?.trim()
  if (anon && anon !== distinctId) {
    properties.$anon_distinct_id = anon.slice(0, 128)
  }
  const set = input.set ? compactSet(input.set) : {}
  if (Object.keys(set).length > 0) {
    properties.$set = set
  }

  void fetch(`${host}/capture/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      api_key: apiKey,
      event: "$identify",
      distinct_id: distinctId,
      properties,
    }),
  }).catch(() => undefined)
}

export function postHogIdentifyFromVisitorRecord(visitor: {
  id: string
  name?: string | null
  email?: string | null
  phone?: string | null
  metadata?: Record<string, unknown> | null
}): void {
  if (!isVisitorIdentifiedForPostHog(visitor)) return

  const meta = (visitor.metadata as Record<string, unknown> | null) ?? null
  const profile = parseVisitorProfileMetadata(meta)
  const anonDistinctId = latestPosthogDistinctIdFromMetadata(meta)
  const distinctId = canonicalPostHogDistinctId(visitor)

  capturePostHogIdentify({
    distinctId,
    anonDistinctId,
    set: {
      name: visitor.name?.trim() || undefined,
      email: visitor.email?.trim() || undefined,
      phone: visitor.phone?.trim() || undefined,
      visitor_id: visitor.id,
      interested_services: profile.interested_services,
      lead_tags: profile.lead_tags,
      follow_up_status: profile.follow_up_status,
    },
  })
}