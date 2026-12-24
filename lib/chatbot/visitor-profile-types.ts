import { z } from "zod"

export const LEAD_TAG_VALUES = [
  "new_client",
  "returning_client",
  "bridal_event",
  "color_correction",
  "gift_card",
  "callback_requested",
  "complaint_or_issue",
] as const

export const FOLLOW_UP_STATUS_VALUES = [
  "self_served",
  "ready_to_book",
  "needs_callback",
  "escalation",
] as const

export const visitorProfilerOutputSchema = z.object({
  name: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  preferred_contact_method: z.enum(["call", "text", "email"]).nullable(),
  interested_services: z.array(z.string()).max(12),
  lead_tags: z.array(z.enum(LEAD_TAG_VALUES)).max(8),
  preferred_stylist: z.string().nullable(),
  preferred_timing: z.string().nullable(),
  service_notes: z.string().max(200).nullable(),
  follow_up_status: z.enum(FOLLOW_UP_STATUS_VALUES).nullable(),
})

export type VisitorProfilerOutput = z.infer<typeof visitorProfilerOutputSchema>

export type VisitorProfileMetadata = {
  manual_fields?: string[]
  preferred_contact_method?: "call" | "text" | "email" | null
  interested_services?: string[]
  lead_tags?: string[]
  preferred_stylist?: string | null
  preferred_timing?: string | null
  service_notes?: string | null
  follow_up_status?: (typeof FOLLOW_UP_STATUS_VALUES)[number] | null
  first_touch?: Record<string, unknown>
  last_touch?: Record<string, unknown>
}

export function parseVisitorProfileMetadata(
  metadata: Record<string, unknown> | null | undefined,
): VisitorProfileMetadata {
  if (!metadata || typeof metadata !== "object") return {}
  return metadata as VisitorProfileMetadata
}

export function visitorNeedsCallback(metadata: VisitorProfileMetadata): boolean {
  if (metadata.follow_up_status === "needs_callback") return true
  return (metadata.lead_tags ?? []).some((t) => t === "callback_requested")
}