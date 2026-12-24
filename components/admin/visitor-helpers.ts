import { visitorLabelFromId } from "@/lib/supabase/visitor-label"
import type { ChatSessionRow, VisitorRow } from "@/lib/supabase/types"
import {
  parseVisitorProfileMetadata,
  visitorNeedsCallback,
} from "@/lib/chatbot/visitor-profile-types"

export type PersonFilter = "all" | "known" | "anonymous" | "needs_callback"

export type VisitorGroup = {
  visitorId: string
  /** All visitor_id values merged into this person (includes `visitorId`). */
  memberVisitorIds: string[]
  visitor: VisitorRow
  sessions: ChatSessionRow[]
  latestActivityAt: string
  latestQuestion: string
  bookedAny: boolean
}

export function syntheticVisitor(visitorId: string): VisitorRow {
  return {
    id: visitorId,
    label: visitorLabelFromId(visitorId),
    name: null,
    email: null,
    phone: null,
    notes: null,
    first_seen_at: "",
    last_seen_at: "",
    metadata: null,
  }
}

export function resolveVisitor(
  visitorId: string,
  visitorsById: Record<string, VisitorRow>,
): VisitorRow {
  return visitorsById[visitorId] ?? syntheticVisitor(visitorId)
}

export function isKnownVisitor(visitor: VisitorRow): boolean {
  return Boolean(
    visitor.name?.trim() || visitor.email?.trim() || visitor.phone?.trim(),
  )
}

export function visitorDisplayTitle(visitor: VisitorRow): string {
  if (visitor.name?.trim()) return visitor.name.trim()
  if (visitor.email?.trim()) return visitor.email.trim()
  if (visitor.phone?.trim()) return visitor.phone.trim()
  return visitor.label?.trim() || visitorLabelFromId(visitor.id)
}

export function latestQuestionForVisitor(
  sessions: ChatSessionRow[],
  latestBySession: Record<string, string>,
  firstBySession: Record<string, string>,
): string {
  const sorted = [...sessions].sort((a, b) => {
    const at = a.last_message_at ?? a.started_at
    const bt = b.last_message_at ?? b.started_at
    return bt.localeCompare(at)
  })
  for (const session of sorted) {
    const latest = latestBySession[session.id]?.trim()
    if (latest) return latest
    const first = firstBySession[session.id]?.trim()
    if (first) return first
  }
  return ""
}

export function buildVisitorGroups(input: {
  sessions: ChatSessionRow[]
  visitorsById: Record<string, VisitorRow>
  latestBySession: Record<string, string>
  firstBySession: Record<string, string>
}): VisitorGroup[] {
  const byVisitor = new Map<string, ChatSessionRow[]>()
  for (const session of input.sessions) {
    const vid = session.visitor_id?.trim() || "unknown"
    const list = byVisitor.get(vid) ?? []
    list.push(session)
    byVisitor.set(vid, list)
  }

  const groups: VisitorGroup[] = []
  for (const [visitorId, visitorSessions] of byVisitor) {
    const sortedSessions = [...visitorSessions].sort((a, b) => {
      const at = a.last_message_at ?? a.started_at
      const bt = b.last_message_at ?? b.started_at
      return bt.localeCompare(at)
    })
    const latestActivityAt =
      sortedSessions[0]?.last_message_at ??
      sortedSessions[0]?.started_at ??
      ""
    groups.push({
      visitorId,
      memberVisitorIds: [visitorId],
      visitor: resolveVisitor(visitorId, input.visitorsById),
      sessions: sortedSessions,
      latestActivityAt,
      latestQuestion: latestQuestionForVisitor(
        sortedSessions,
        input.latestBySession,
        input.firstBySession,
      ),
      bookedAny: sortedSessions.some((s) => s.clicked_book_now),
    })
  }

  groups.sort((a, b) => b.latestActivityAt.localeCompare(a.latestActivityAt))
  return groups
}

export function matchesPersonFilter(visitor: VisitorRow, filter: PersonFilter): boolean {
  if (filter === "all") return true
  const meta = parseVisitorProfileMetadata(
    (visitor.metadata as Record<string, unknown> | null) ?? null,
  )
  if (filter === "needs_callback") return visitorNeedsCallback(meta)
  const known = isKnownVisitor(visitor)
  return filter === "known" ? known : !known
}