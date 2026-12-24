import {
  RATE_LIMIT_MAX_REQUESTS,
  RATE_LIMIT_WINDOW_MS,
  SESSION_RATE_LIMIT_MAX_REQUESTS,
} from "./constants"

type Bucket = { count: number; resetAt: number }

const buckets = new Map<string, Bucket>()

export function clearRateLimitsForTests(): void {
  buckets.clear()
}

function consumeToken(
  key: string,
  maxRequests: number,
  now: number,
): { allowed: boolean; retryAfterSec?: number } {
  let bucket = buckets.get(key)

  if (!bucket || now >= bucket.resetAt) {
    bucket = { count: 0, resetAt: now + RATE_LIMIT_WINDOW_MS }
    buckets.set(key, bucket)
  }

  if (bucket.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((bucket.resetAt - now) / 1000),
    }
  }

  bucket.count += 1
  return { allowed: true }
}

export function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now()
  return consumeToken(`ip:${ip || "unknown"}`, RATE_LIMIT_MAX_REQUESTS, now)
}

export function checkSessionRateLimit(
  clientSessionId: string,
): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now()
  return consumeToken(
    `session:${clientSessionId}`,
    SESSION_RATE_LIMIT_MAX_REQUESTS,
    now,
  )
}

export function checkCompositeRateLimit(
  ip: string,
  clientSessionId?: string | null,
): { allowed: boolean; retryAfterSec?: number } {
  const ipResult = checkRateLimit(ip)
  if (!ipResult.allowed) return ipResult
  if (clientSessionId) {
    const sessionResult = checkSessionRateLimit(clientSessionId)
    if (!sessionResult.allowed) return sessionResult
  }
  return { allowed: true }
}