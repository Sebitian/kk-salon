import type { ReactNode } from "react"
import type { ChatSessionRow, VisitorRow } from "@/lib/supabase/types"
import {
  parseVisitorProfileMetadata,
} from "@/lib/chatbot/visitor-profile-types"

const TAG_LABELS: Record<string, string> = {
  new_client: "New client",
  returning_client: "Returning client",
  bridal_event: "Bridal / event",
  color_correction: "Color correction",
  gift_card: "Gift card",
  callback_requested: "Callback requested",
  complaint_or_issue: "Issue / complaint",
}

const FOLLOW_UP_LABELS: Record<string, string> = {
  self_served: "Self-served",
  ready_to_book: "Ready to book",
  needs_callback: "Needs callback",
  escalation: "Escalation",
}

function Pill({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "accent" | "warn" }) {
  const className =
    tone === "accent"
      ? "bg-salon-raspberry/10 text-salon-raspberry"
      : tone === "warn"
        ? "bg-amber-50 text-amber-900"
        : "bg-[#faf8f5] text-salon-brown/75"
  return (
    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${className}`}>
      {children}
    </span>
  )
}

export default function VisitorProfilePanel({
  visitor,
  sessions,
  bookedAny,
}: {
  visitor: VisitorRow
  sessions: ChatSessionRow[]
  bookedAny: boolean
}) {
  const meta = parseVisitorProfileMetadata(
    (visitor.metadata as Record<string, unknown> | null) ?? null,
  )

  const tags = meta.lead_tags ?? []
  const services = meta.interested_services ?? []
  const followUp = meta.follow_up_status

  const firstTouch = meta.first_touch as Record<string, unknown> | undefined
  const lastTouch = meta.last_touch as Record<string, unknown> | undefined
  const entryPage =
    (lastTouch?.page_path as string | undefined) ??
    sessions[0]?.page_path ??
  "/"
  const referrer = (firstTouch?.referrer as string | undefined) ?? undefined
  const utm = (firstTouch?.utm as Record<string, string> | undefined) ?? undefined
  const deviceRaw =
    (lastTouch?.device_type as string | undefined) ??
    (firstTouch?.device_type as string | undefined)
  const device =
    deviceRaw === "mobile" ? "Mobile" : deviceRaw === "desktop" ? "Desktop" : undefined

  const utmLine = utm
    ? [utm.utm_source, utm.utm_medium, utm.utm_campaign].filter(Boolean).join(" · ")
    : ""

  const hasInsight =
    tags.length > 0 ||
    services.length > 0 ||
    followUp ||
    meta.preferred_contact_method ||
    meta.preferred_stylist ||
    meta.preferred_timing ||
    meta.service_notes ||
    entryPage ||
    referrer ||
    utmLine ||
    device ||
    bookedAny

  if (!hasInsight) return null

  return (
    <div className="mt-3 space-y-2 border-t border-black/[0.05] pt-3">
      <div className="flex flex-wrap gap-1.5">
        {followUp && (
          <Pill tone={followUp === "needs_callback" || followUp === "escalation" ? "warn" : "accent"}>
            {FOLLOW_UP_LABELS[followUp] ?? followUp}
          </Pill>
        )}
        {tags.map((tag) => (
          <Pill key={tag} tone={tag === "callback_requested" ? "warn" : "neutral"}>
            {TAG_LABELS[tag] ?? tag}
          </Pill>
        ))}
        {bookedAny && <Pill tone="accent">Book Now clicked</Pill>}
      </div>

      {services.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {services.map((service) => (
            <span
              key={service}
              className="rounded-full border border-[#f3b8d4]/80 bg-white px-2 py-0.5 text-[10px] font-medium text-salon-brown"
            >
              {service}
            </span>
          ))}
        </div>
      )}

      <motionlessDetail
        preferredContact={meta.preferred_contact_method}
        stylist={meta.preferred_stylist}
        timing={meta.preferred_timing}
        serviceNotes={meta.service_notes}
      />

      <p className="text-[11px] leading-relaxed text-salon-brown/55">
        {entryPage && <span>Entry {entryPathLabel(entryPage)}</span>}
        {referrer && (
          <>
            {entryPage ? " · " : ""}
            <span>Referrer {referrer}</span>
          </>
        )}
        {utmLine && (
          <>
            {(entryPage || referrer) ? " · " : ""}
            <span>UTM {utmLine}</span>
          </>
        )}
        {device && (
          <>
            {(entryPage || referrer || utmLine) ? " · " : ""}
            <span>{device}</span>
          </>
        )}
      </p>
    </div>
  )
}

function entryPathLabel(path: string) {
  return path.length > 48 ? `${path.slice(0, 47)}…` : path
}

function motionlessDetail({
  preferredContact,
  stylist,
  timing,
  serviceNotes,
}: {
  preferredContact?: string | null
  stylist?: string | null
  timing?: string | null
  serviceNotes?: string | null
}) {
  const items = [
    preferredContact ? `Contact via ${preferredContact}` : null,
    stylist ? `Stylist: ${stylist}` : null,
    timing ? `Timing: ${timing}` : null,
    serviceNotes ? `Notes: ${serviceNotes}` : null,
  ].filter(Boolean)

  if (items.length === 0) return null
  return <p className="text-xs text-salon-brown/65">{items.join(" · ")}</p>
}