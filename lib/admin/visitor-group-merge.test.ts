import { describe, expect, it } from "vitest"
import { buildVisitorGroups, type VisitorGroup } from "@/components/admin/visitor-helpers"
import type { ChatSessionRow, VisitorRow } from "@/lib/supabase/types"
import {
  mergeVisitorGroupsByContact,
  normalizeContactPhone,
} from "@/lib/admin/visitor-group-merge"

function session(id: string, visitorId: string, startedAt: string): ChatSessionRow {
  return {
    id,
    client_session_id: id,
    visitor_id: visitorId,
    page_path: "/",
    user_agent: null,
    started_at: startedAt,
    last_message_at: startedAt,
    message_count: 1,
    clicked_book_now: false,
    metadata: null,
  }
}

function visitor(
  id: string,
  partial: Partial<VisitorRow> & { email?: string | null; phone?: string | null },
): VisitorRow {
  return {
    id,
    label: id.slice(0, 8),
    name: null,
    email: null,
    phone: null,
    notes: null,
    first_seen_at: "2026-01-01T00:00:00Z",
    last_seen_at: partial.last_seen_at ?? "2026-01-02T00:00:00Z",
    metadata: partial.metadata ?? null,
    ...partial,
  }
}

describe("mergeVisitorGroupsByContact", () => {
  it("merges two visitor ids with the same email into one group with combined sessions", () => {
    const v1 = visitor("vid-a", {
      email: "elena.morales.demo@example.com",
      last_seen_at: "2026-01-02T05:20:00Z",
    })
    const v2 = visitor("vid-b", {
      email: "elena.morales.demo@example.com",
      last_seen_at: "2026-01-02T05:21:00Z",
    })
    const sessions = [
      session("s1", "vid-a", "2026-01-02T05:20:00Z"),
      session("s2", "vid-b", "2026-01-02T05:21:00Z"),
    ]
    const base = buildVisitorGroups({
      sessions,
      visitorsById: { "vid-a": v1, "vid-b": v2 },
      latestBySession: {},
      firstBySession: {},
    })
    expect(base).toHaveLength(2)

    const merged = mergeVisitorGroupsByContact(base, {}, {})
    expect(merged).toHaveLength(1)
    expect(merged[0].sessions).toHaveLength(2)
    expect(merged[0].memberVisitorIds).toEqual(
      expect.arrayContaining(["vid-a", "vid-b"]),
    )
    expect(merged[0].sessions.map((s) => s.id)).toEqual(["s2", "s1"])
  })

  it("merges on shared normalized phone digits", () => {
    const v1 = visitor("p1", { phone: "(847) 555-0188" })
    const v2 = visitor("p2", { phone: "847-555-0188" })
    const sessions = [
      session("s1", "p1", "2026-01-01T10:00:00Z"),
      session("s2", "p2", "2026-01-01T11:00:00Z"),
    ]
    const base = buildVisitorGroups({
      sessions,
      visitorsById: { p1: v1, p2: v2 },
      latestBySession: {},
      firstBySession: {},
    })
    const merged = mergeVisitorGroupsByContact(base, {}, {})
    expect(merged).toHaveLength(1)
    expect(merged[0].sessions).toHaveLength(2)
  })

  it("keeps anonymous visitors without email or phone separate", () => {
    const sessions = [
      session("s1", "anon-1", "2026-01-01T10:00:00Z"),
      session("s2", "anon-2", "2026-01-01T11:00:00Z"),
    ]
    const base = buildVisitorGroups({
      sessions,
      visitorsById: {},
      latestBySession: {},
      firstBySession: {},
    })
    const merged = mergeVisitorGroupsByContact(base, {}, {})
    expect(merged).toHaveLength(2)
  })

  it("never merges unrelated visitors on salon phone", () => {
    expect(normalizeContactPhone("(847) 821-6604")).toBeNull()
    const v1 = visitor("s1", { phone: "(847) 821-6604" })
    const v2 = visitor("s2", { phone: "(847) 821-6604" })
    const groups: VisitorGroup[] = [
      {
        visitorId: "s1",
        memberVisitorIds: ["s1"],
        visitor: v1,
        sessions: [session("a", "s1", "2026-01-01T10:00:00Z")],
        latestActivityAt: "2026-01-01T10:00:00Z",
        latestQuestion: "",
        bookedAny: false,
      },
      {
        visitorId: "s2",
        memberVisitorIds: ["s2"],
        visitor: v2,
        sessions: [session("b", "s2", "2026-01-01T11:00:00Z")],
        latestActivityAt: "2026-01-01T11:00:00Z",
        latestQuestion: "",
        bookedAny: false,
      },
    ]
    const merged = mergeVisitorGroupsByContact(groups, {}, {})
    expect(merged).toHaveLength(2)
  })
})