import {
  isBlocklistedSalonEmail,
  isBlocklistedSalonPhone,
  phoneDigitsOnly,
} from "@/lib/chatbot/salon-contact-blocklist"
import { parseVisitorProfileMetadata } from "@/lib/chatbot/visitor-profile-types"
import type { ChatSessionRow, VisitorRow } from "@/lib/supabase/types"
import type { VisitorGroup } from "@/components/admin/visitor-helpers"
import { latestQuestionForVisitor } from "@/components/admin/visitor-helpers"

export function normalizeContactEmail(email: string | null | undefined): string | null {
  const trimmed = email?.trim().toLowerCase()
  if (!trimmed) return null
  if (isBlocklistedSalonEmail(trimmed)) return null
  return trimmed
}

export function normalizeContactPhone(phone: string | null | undefined): string | null {
  if (!phone?.trim()) return null
  if (isBlocklistedSalonPhone(phone)) return null
  const digits = phoneDigitsOnly(phone)
  if (digits.length !== 10) return null
  return digits
}

function visitorPriorityScore(visitor: VisitorRow): number {
  const meta = parseVisitorProfileMetadata(
    (visitor.metadata as Record<string, unknown> | null) ?? null,
  )
  const manualBoost = (meta.manual_fields?.length ?? 0) * 1_000_000_000_000
  const lastSeen = Date.parse(visitor.last_seen_at || visitor.first_seen_at || "0") || 0
  return manualBoost + lastSeen
}

export function mergeVisitorRows(visitors: VisitorRow[]): VisitorRow {
  const ordered = [...visitors].sort(
    (a, b) => visitorPriorityScore(b) - visitorPriorityScore(a),
  )
  const primary = { ...ordered[0] }
  for (const other of ordered.slice(1)) {
    if (!primary.name?.trim() && other.name?.trim()) primary.name = other.name
    if (!primary.email?.trim() && other.email?.trim()) primary.email = other.email
    if (!primary.phone?.trim() && other.phone?.trim()) primary.phone = other.phone
    if (!primary.notes?.trim() && other.notes?.trim()) primary.notes = other.notes
    if (!primary.label?.trim() && other.label?.trim()) primary.label = other.label
    const primaryFirst = Date.parse(primary.first_seen_at || "0") || Infinity
    const otherFirst = Date.parse(other.first_seen_at || "0") || Infinity
    if (otherFirst < primaryFirst) primary.first_seen_at = other.first_seen_at
    const primaryLast = Date.parse(primary.last_seen_at || "0") || 0
    const otherLast = Date.parse(other.last_seen_at || "0") || 0
    if (otherLast > primaryLast) primary.last_seen_at = other.last_seen_at
  }
  return primary
}

function dedupeSessions(sessions: ChatSessionRow[]): ChatSessionRow[] {
  const byId = new Map<string, ChatSessionRow>()
  for (const session of sessions) {
    byId.set(session.id, session)
  }
  return [...byId.values()].sort((a, b) => {
    const at = a.last_message_at ?? a.started_at
    const bt = b.last_message_at ?? b.started_at
    return bt.localeCompare(at)
  })
}

function combineGroups(
  parts: VisitorGroup[],
  latestBySession: Record<string, string>,
  firstBySession: Record<string, string>,
): VisitorGroup {
  const visitors = parts.map((p) => p.visitor)
  const visitor = mergeVisitorRows(visitors)
  const memberVisitorIds = [
    ...new Set(parts.flatMap((p) => p.memberVisitorIds ?? [p.visitorId])),
  ]
  const sessions = dedupeSessions(parts.flatMap((p) => p.sessions))
  const latestActivityAt =
    sessions[0]?.last_message_at ?? sessions[0]?.started_at ?? ""
  return {
    visitorId: visitor.id,
    memberVisitorIds,
    visitor,
    sessions,
    latestActivityAt,
    latestQuestion: latestQuestionForVisitor(
      sessions,
      latestBySession,
      firstBySession,
    ),
    bookedAny: sessions.some((s) => s.clicked_book_now),
  }
}

/** Merge PEOPLE rows that share the same email or normalized US phone. */
export function mergeVisitorGroupsByContact(
  groups: VisitorGroup[],
  latestBySession: Record<string, string>,
  firstBySession: Record<string, string>,
): VisitorGroup[] {
  const n = groups.length
  if (n === 0) return []

  const parent = groups.map((_, index) => index)
  const find = (index: number): number => {
    if (parent[index] !== index) parent[index] = find(parent[index])
    return parent[index]
  }
  const unite = (a: number, b: number) => {
    const ra = find(a)
    const rb = find(b)
    if (ra !== rb) parent[rb] = ra
  }

  const emailToIndex = new Map<string, number>()
  const phoneToIndex = new Map<string, number>()

  for (let i = 0; i < n; i++) {
    const email = normalizeContactEmail(groups[i].visitor.email)
    const phone = normalizeContactPhone(groups[i].visitor.phone)
    if (email) {
      const prior = emailToIndex.get(email)
      if (prior !== undefined) unite(i, prior)
      else emailToIndex.set(email, i)
    }
    if (phone) {
      const prior = phoneToIndex.get(phone)
      if (prior !== undefined) unite(i, prior)
      else phoneToIndex.set(phone, i)
    }
  }

  const buckets = new Map<number, VisitorGroup[]>()
  for (let i = 0; i < n; i++) {
    const root = find(i)
    const list = buckets.get(root) ?? []
    list.push(groups[i])
    buckets.set(root, list)
  }

  const merged = [...buckets.values()].map((parts) =>
    combineGroups(parts, latestBySession, firstBySession),
  )
  merged.sort((a, b) => b.latestActivityAt.localeCompare(a.latestActivityAt))
  return merged
}