export type DeviceType = "mobile" | "desktop"

export type ChatUtmParams = {
  utm_source?: string
  utm_medium?: string
  utm_campaign?: string
}

export type ChatPassiveContext = {
  pagePath: string
  referrer?: string
  utm?: ChatUtmParams
  deviceType?: DeviceType
}

const MAX_REFERRER_LEN = 512
const MAX_UTM_LEN = 120

function trimField(value: unknown, maxLen: number): string | undefined {
  if (typeof value !== "string") return undefined
  const trimmed = value.trim()
  if (!trimmed) return undefined
  return trimmed.slice(0, maxLen)
}

/** Sanitize client-supplied passive context on the server. */
export function sanitizePassiveContext(input: unknown): ChatPassiveContext | null {
  if (!input || typeof input !== "object") return null
  const raw = input as Record<string, unknown>
  const pagePath = trimField(raw.pagePath, 512) ?? "/"

  let referrer = trimField(raw.referrer, MAX_REFERRER_LEN)
  if (referrer) {
    try {
      const url = new URL(referrer)
      if (url.protocol !== "http:" && url.protocol !== "https:") referrer = undefined
      else referrer = url.hostname + url.pathname.slice(0, 200)
    } catch {
      referrer = referrer.slice(0, MAX_REFERRER_LEN)
    }
  }

  let utm: ChatUtmParams | undefined
  if (raw.utm && typeof raw.utm === "object") {
    const u = raw.utm as Record<string, unknown>
    const source = trimField(u.utm_source, MAX_UTM_LEN)
    const medium = trimField(u.utm_medium, MAX_UTM_LEN)
    const campaign = trimField(u.utm_campaign, MAX_UTM_LEN)
    if (source || medium || campaign) {
      utm = {
        ...(source ? { utm_source: source } : {}),
        ...(medium ? { utm_medium: medium } : {}),
        ...(campaign ? { utm_campaign: campaign } : {}),
      }
    }
  }

  const deviceType =
    raw.deviceType === "mobile" || raw.deviceType === "desktop" ? raw.deviceType : undefined

  return { pagePath, referrer, utm, deviceType }
}

export function touchSignalFromPassive(
  passive: ChatPassiveContext,
): Record<string, unknown> {
  return {
    page_path: passive.pagePath,
    ...(passive.referrer ? { referrer: passive.referrer } : {}),
    ...(passive.utm ? { utm: passive.utm } : {}),
    ...(passive.deviceType ? { device_type: passive.deviceType } : {}),
    captured_at: new Date().toISOString(),
  }
}

export function mergeVisitorTouchMetadata(
  existing: Record<string, unknown> | null | undefined,
  passive: ChatPassiveContext,
): Record<string, unknown> {
  const base = { ...(existing ?? {}) }
  const touch = touchSignalFromPassive(passive)
  if (!base.first_touch) base.first_touch = touch
  base.last_touch = touch
  return base
}

export function mergeSessionMetadata(
  existing: Record<string, unknown> | null | undefined,
  passive: ChatPassiveContext,
): Record<string, unknown> {
  return {
    ...(existing ?? {}),
    ...touchSignalFromPassive(passive),
  }
}