import { describe, expect, it } from "vitest"
import { mergePosthogIntoMetadata } from "@/lib/analytics/posthog-metadata"

describe("mergePosthogIntoMetadata", () => {
  it("stores latest ids and accumulates distinct ids", () => {
    const a = mergePosthogIntoMetadata(null, {
      distinctId: "anon-a",
      sessionId: "sess-1",
    })
    expect(a.posthog_distinct_id).toBe("anon-a")
    expect(a.posthog_session_id).toBe("sess-1")
    expect(a.posthog_distinct_ids).toEqual(["anon-a"])

    const b = mergePosthogIntoMetadata(a, {
      distinctId: "anon-b",
      sessionId: "sess-2",
    })
    expect(b.posthog_distinct_id).toBe("anon-b")
    expect(b.posthog_session_id).toBe("sess-2")
    expect(b.posthog_distinct_ids).toEqual(["anon-a", "anon-b"])
  })

  it("ignores invalid ids", () => {
    const merged = mergePosthogIntoMetadata({}, { distinctId: "  ", sessionId: "ok" })
    expect(merged.posthog_distinct_id).toBeUndefined()
    expect(merged.posthog_session_id).toBe("ok")
  })
})