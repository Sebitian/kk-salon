import {
  extractEmailFromText,
  extractUsPhoneFromText,
} from "@/lib/chatbot/extract-contact"
import {
  sanitizeSalonContactEmail,
  sanitizeSalonContactPhone,
} from "@/lib/chatbot/salon-contact-blocklist"
import type { VisitorProfilerOutput } from "@/lib/chatbot/visitor-profile-types"
import { parseVisitorProfileMetadata } from "@/lib/chatbot/visitor-profile-types"

export type MergeVisitorProfileInput = {
  existing: {
    name: string | null
    email: string | null
    phone: string | null
    notes: string | null
    metadata: Record<string, unknown> | null
  }
  extracted: Partial<VisitorProfilerOutput>
  regexFallbackText?: string
}

export type MergeVisitorProfileResult = {
  name: string | null
  email: string | null
  phone: string | null
  notes: string | null
  metadata: Record<string, unknown>
}

function dedupeStrings(values: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of values) {
    const v = raw.trim()
    if (!v) continue
    const key = v.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(v)
  }
  return out
}

function isManualField(manualFields: string[], field: string): boolean {
  return manualFields.includes(field)
}

function coalesceString(
  current: string | null,
  next: string | null | undefined,
  manualFields: string[],
  field: string,
): string | null {
  if (isManualField(manualFields, field) && current?.trim()) return current
  const candidate = next?.trim()
  if (candidate) return candidate
  return current
}

export function mergeVisitorProfile(input: MergeVisitorProfileInput): MergeVisitorProfileResult {
  const meta = parseVisitorProfileMetadata(input.existing.metadata)
  const manualFields = meta.manual_fields ?? []

  const regexEmail = input.regexFallbackText
    ? extractEmailFromText(input.regexFallbackText)
    : null
  const regexPhone = input.regexFallbackText
    ? extractUsPhoneFromText(input.regexFallbackText)
    : null

  const name = coalesceString(input.existing.name, input.extracted.name, manualFields, "name")
  const extractedEmail = sanitizeSalonContactEmail(input.extracted.email)
  const extractedPhone = sanitizeSalonContactPhone(input.extracted.phone)

  const email = coalesceString(
    input.existing.email,
    extractedEmail ?? regexEmail,
    manualFields,
    "email",
  )
  const phone = coalesceString(
    input.existing.phone,
    extractedPhone ?? regexPhone,
    manualFields,
    "phone",
  )

  const notes = input.existing.notes

  const nextMeta: Record<string, unknown> = { ...meta }

  if (input.extracted.preferred_contact_method) {
    nextMeta.preferred_contact_method = input.extracted.preferred_contact_method
  }
  if (input.extracted.preferred_stylist?.trim()) {
    nextMeta.preferred_stylist = input.extracted.preferred_stylist.trim().slice(0, 120)
  }
  if (input.extracted.preferred_timing?.trim()) {
    nextMeta.preferred_timing = input.extracted.preferred_timing.trim().slice(0, 160)
  }
  if (input.extracted.service_notes?.trim()) {
    nextMeta.service_notes = input.extracted.service_notes.trim().slice(0, 200)
  }
  if (input.extracted.follow_up_status) {
    nextMeta.follow_up_status = input.extracted.follow_up_status
  }

  if (input.extracted.interested_services?.length) {
    nextMeta.interested_services = dedupeStrings([
      ...(meta.interested_services ?? []),
      ...input.extracted.interested_services,
    ])
  }

  if (input.extracted.lead_tags?.length) {
    nextMeta.lead_tags = dedupeStrings([
      ...(meta.lead_tags ?? []),
      ...input.extracted.lead_tags,
    ])
  }

  return {
    name,
    email,
    phone,
    notes,
    metadata: nextMeta,
  }
}