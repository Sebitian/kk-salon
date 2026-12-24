import { describe, expect, it, beforeEach } from "vitest"
import {
  checkCompositeRateLimit,
  checkRateLimit,
  clearRateLimitsForTests,
} from "@/lib/chatbot/rate-limit"
import { RATE_LIMIT_MAX_REQUESTS } from "@/lib/chatbot/constants"

describe("rate-limit", () => {
  beforeEach(() => {
    clearRateLimitsForTests()
  })

  it("blocks after max IP requests in window", () => {
    const ip = "203.0.113.10"
    for (let i = 0; i < RATE_LIMIT_MAX_REQUESTS; i++) {
      expect(checkRateLimit(ip).allowed).toBe(true)
    }
    expect(checkRateLimit(ip).allowed).toBe(false)
  })

  it("applies session bucket separately in composite check", () => {
    const ip = "203.0.113.11"
    const session = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
    for (let i = 0; i < RATE_LIMIT_MAX_REQUESTS; i++) {
      expect(checkCompositeRateLimit(ip, session).allowed).toBe(true)
    }
    expect(checkCompositeRateLimit(ip, session).allowed).toBe(false)
  })
})