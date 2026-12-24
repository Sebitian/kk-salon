"use client"

import { ExternalLink, X } from "lucide-react"
import type { ReactNode } from "react"
import type { ChatSessionRow, VisitorRow } from "@/lib/supabase/types"
import {
  latestPosthogDistinctIdFromMetadata,
} from "@/lib/analytics/posthog-metadata"
import { posthogPersonsSearchUrl } from "@/lib/analytics/posthog-server-identify"
import {
  parseVisitorProfileMetadata,
} from "@/lib/chatbot/visitor-profile-types"
import {
  isKnownVisitor,
  visitorDisplayTitle,
} from "@/components/admin/visitor-helpers"
import VisitorProfilePanel from "@/components/admin/visitor-profile-panel"

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-[11px] font-bold uppercase tracking-wide text-salon-brown/50">
        {title}
      </h3>
      {children}
    </section>
  )
}

function FieldRow({
  label,
  value,
  breakable = false,
}: {
  label: string
  value: ReactNode
  breakable?: boolean
}) {
  return (
    <div className="min-w-0 flex flex-col gap-0.5 text-sm">
      <span className="text-[11px] font-medium text-salon-brown/45">{label}</span>
      <span
        className={`text-salon-brown ${breakable ? "break-all [overflow-wrap:anywhere]" : ""}`}
      >
        {value || "—"}
      </span>
    </div>
  )
}

function formatWhen(iso: string | null) {
  if (!iso) return "—"
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export default function VisitorProfileDrawer({
  open,
  visitor,
  sessions,
  bookedAny,
  firstBySession,
  onClose,
  onEditProfile,
  onSelectSession,
}: {
  open: boolean
  visitor: VisitorRow
  sessions: ChatSessionRow[]
  bookedAny: boolean
  firstBySession: Record<string, string>
  onClose: () => void
  onEditProfile: () => void
  onSelectSession: (sessionId: string) => void
}) {
  if (!open) return null

  const meta = parseVisitorProfileMetadata(
    (visitor.metadata as Record<string, unknown> | null) ?? null,
  )
  const posthogDistinctId =
    latestPosthogDistinctIdFromMetadata(
      (visitor.metadata as Record<string, unknown> | null) ?? null,
    ) ??
    sessions
      .map((s) =>
        latestPosthogDistinctIdFromMetadata(
          (s.metadata as Record<string, unknown> | null) ?? null,
        ),
      )
      .find(Boolean)

  const posthogUrl = posthogPersonsSearchUrl({
    email: visitor.email,
    posthogDistinctId,
  })

  const firstTouch = meta.first_touch as Record<string, unknown> | undefined
  const lastTouch = meta.last_touch as Record<string, unknown> | undefined
  const oldestSession = [...sessions].sort((a, b) =>
    a.started_at.localeCompare(b.started_at),
  )[0]
  const entryPage =
    (firstTouch?.page_path as string | undefined) ??
    oldestSession?.page_path ??
    "/"
  const referrer = (firstTouch?.referrer as string | undefined) ?? undefined
  const utm = (firstTouch?.utm as Record<string, string> | undefined) ?? undefined
  const utmLine = utm
    ? [utm.utm_source, utm.utm_medium, utm.utm_campaign].filter(Boolean).join(" · ")
    : ""
  const deviceRaw =
    (lastTouch?.device_type as string | undefined) ??
    (firstTouch?.device_type as string | undefined)
  const device =
    deviceRaw === "mobile" ? "Mobile" : deviceRaw === "desktop" ? "Desktop" : undefined

  const followUp = meta.follow_up_status
  const tags = meta.lead_tags ?? []

  const sortedSessions = [...sessions].sort((a, b) => {
    const at = a.last_message_at ?? a.started_at
    const bt = b.last_message_at ?? b.started_at
    return bt.localeCompare(at)
  })

  return (
  <>
    <button
      type="button"
      aria-label="Close profile"
      className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px]"
      onClick={onClose}
    />
    <aside
      className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md min-w-0 flex-col border-l border-black/[0.08] bg-white shadow-2xl"
      role="dialog"
      aria-labelledby="visitor-profile-title"
    >
      <header className="flex shrink-0 items-start justify-between gap-3 border-b border-black/[0.06] bg-[#fffafb] px-5 py-4">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-salon-raspberry">
            Visitor profile
          </p>
          <h2 id="visitor-profile-title" className="truncate text-lg font-semibold text-salon-brown">
            {visitorDisplayTitle(visitor)}
          </h2>
          <p className="mt-0.5 text-xs text-salon-brown/55">
            {isKnownVisitor(visitor) ? "Known visitor" : "Anonymous"} · {sessions.length} chat
            {sessions.length === 1 ? "" : "s"}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full border border-black/10 p-2 text-salon-brown/70 hover:bg-white"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
      </header>

      <div className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-5 py-4">
        <div className="space-y-6">
          <Section title="Identity & contact">
            <IdentityBlock visitor={visitor} onEditProfile={onEditProfile} />
          </Section>

          <Section title="AI salon profile">
            <div className="rounded-xl border border-black/[0.06] bg-[#faf8f5]/80 p-3">
              <VisitorProfilePanel
                visitor={visitor}
                sessions={sessions}
                bookedAny={bookedAny}
              />
              {!followUp && tags.length === 0 && !meta.interested_services?.length && (
                <p className="text-xs text-salon-brown/50">No AI insights yet.</p>
              )}
            </div>
          </Section>

          <Section title="Acquisition & browsing">
            <AcquisitionBlock
              entryPage={entryPage}
              referrer={referrer}
              utmLine={utmLine}
              device={device}
              bookedAny={bookedAny}
              firstSeen={visitor.first_seen_at}
              lastSeen={visitor.last_seen_at}
              totalChats={sessions.length}
              posthogDistinctId={posthogDistinctId}
              posthogUrl={posthogUrl}
            />
          </Section>

          <Section title="Session history">
            <ul className="space-y-2">
              {sortedSessions.map((session) => {
                const firstQ = firstBySession[session.id]?.trim()
                return (
                  <li key={session.id}>
                    <button
                      type="button"
                      onClick={() => onSelectSession(session.id)}
                      className="w-full rounded-xl border border-black/[0.06] bg-white px-3 py-2.5 text-left transition hover:border-[#f3b8d4]/80 hover:bg-[#fffafb]"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="text-xs font-semibold text-salon-brown">
                          {formatWhen(session.started_at)}
                        </span>
                        <span className="text-[10px] text-salon-brown/45">
                          {session.message_count} msgs
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-salon-brown/55">
                        {session.page_path || "/"}
                        {session.clicked_book_now ? " · Book Now" : ""}
                      </p>
                      {firstQ && (
                        <p className="mt-1 line-clamp-2 text-xs text-salon-brown/75">
                          {firstQ}
                        </p>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          </Section>
        </div>
      </div>
    </aside>
  </>
  )
}

function IdentityBlock({
  visitor,
  onEditProfile,
}: {
  visitor: VisitorRow
  onEditProfile: () => void
}) {
  const meta = parseVisitorProfileMetadata(
    (visitor.metadata as Record<string, unknown> | null) ?? null,
  )
  const preferred = meta.preferred_contact_method

  return (
    <div className="space-y-3 rounded-xl border border-black/[0.06] p-3">
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <FieldRow label="Name" value={visitor.name} breakable />
        <FieldRow label="Email" value={visitor.email} breakable />
        <FieldRow label="Phone" value={visitor.phone} breakable />
        <FieldRow
          label="Preferred contact"
          value={
            preferred === "call"
              ? "Phone call"
              : preferred === "text"
                ? "Text"
                : preferred === "email"
                  ? "Email"
                  : null
          }
        />
      </div>
      {visitor.notes?.trim() && (
        <FieldRow label="Notes" value={visitor.notes} />
      )}
      <button
        type="button"
        onClick={onEditProfile}
        className="rounded-full border border-black/10 px-3 py-1.5 text-xs font-medium text-salon-brown/80 hover:bg-[#faf8f5]"
      >
        Edit profile
      </button>
    </div>
  )
}

function AcquisitionBlock({
  entryPage,
  referrer,
  utmLine,
  device,
  bookedAny,
  firstSeen,
  lastSeen,
  totalChats,
  posthogDistinctId,
  posthogUrl,
}: {
  entryPage: string
  referrer?: string
  utmLine: string
  device?: string
  bookedAny: boolean
  firstSeen: string
  lastSeen: string
  totalChats: number
  posthogDistinctId?: string
  posthogUrl: string | null
}) {
  return (
    <div className="space-y-3 rounded-xl border border-black/[0.06] p-3 text-sm">
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <FieldRow label="Entry page" value={entryPage} breakable />
        <FieldRow label="Referrer" value={referrer} breakable />
        <FieldRow label="UTM" value={utmLine || undefined} />
        <FieldRow label="Device" value={device} />
        <FieldRow label="First seen" value={formatWhen(firstSeen)} />
        <FieldRow label="Last seen" value={formatWhen(lastSeen)} />
        <FieldRow label="Total chats" value={String(totalChats)} />
        <FieldRow
          label="Book Now clicked"
          value={bookedAny ? "Yes" : "No"}
        />
      </div>
      {posthogDistinctId && (
        <FieldRow
          label="PostHog distinct id"
          value={<code className="text-xs">{posthogDistinctId}</code>}
          breakable
        />
      )}
      {posthogUrl && (
        <a
          href={posthogUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-salon-raspberry hover:underline"
        >
          Open in PostHog
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      )}
    </div>
  )
}