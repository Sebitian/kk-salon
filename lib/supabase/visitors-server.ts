import type { SupabaseClient } from "@supabase/supabase-js"
import type { PostHogContextIds } from "@/lib/analytics/posthog-metadata"
import { mergePosthogIntoMetadata } from "@/lib/analytics/posthog-metadata"
import { postHogIdentifyFromVisitorRecord } from "@/lib/analytics/posthog-server-identify"
import type { ChatPassiveContext } from "@/lib/chatbot/passive-context"
import { mergeVisitorTouchMetadata } from "@/lib/chatbot/passive-context"
import {
  extractEmailFromText,
  extractUsPhoneFromText,
} from "@/lib/chatbot/extract-contact"
import { visitorLabelFromId } from "@/lib/supabase/visitor-label"

export async function upsertVisitorFromChat(
  supabase: SupabaseClient,
  input: {
    visitorId: string
    userContent: string
    passiveContext?: ChatPassiveContext | null
    posthog?: PostHogContextIds
  },
): Promise<void> {
  const id = input.visitorId.trim().slice(0, 256)
  if (!id || id === "anonymous") return

  const now = new Date().toISOString()
  const label = visitorLabelFromId(id)
  const extractedEmail = extractEmailFromText(input.userContent)
  const extractedPhone = extractUsPhoneFromText(input.userContent)

  const { data: existing, error: selectError } = await supabase
    .from("visitors")
    .select("id, name, email, phone, notes, metadata")
    .eq("id", id)
    .maybeSingle()

  if (selectError) throw selectError

  let mergedMetadata: Record<string, unknown> | undefined
  const existingMeta = (existing?.metadata as Record<string, unknown> | null) ?? null
  if (input.passiveContext || input.posthog) {
    let meta = input.passiveContext
      ? mergeVisitorTouchMetadata(existingMeta, input.passiveContext)
      : { ...(existingMeta ?? {}) }
    if (input.posthog) {
      meta = mergePosthogIntoMetadata(meta, input.posthog)
    }
    mergedMetadata = meta
  }

  if (!existing) {
    const { error: insertError } = await supabase.from("visitors").insert({
      id,
      label,
      email: extractedEmail,
      phone: extractedPhone,
      first_seen_at: now,
      last_seen_at: now,
      metadata: mergedMetadata ?? {},
    })
    if (insertError) throw insertError
    postHogIdentifyFromVisitorRecord({
      id,
      email: extractedEmail,
      phone: extractedPhone,
      metadata: mergedMetadata ?? {},
    })
    return
  }

  const patch: Record<string, unknown> = { last_seen_at: now }
  if (extractedEmail && !existing.email) patch.email = extractedEmail
  if (extractedPhone && !existing.phone) patch.phone = extractedPhone
  if (mergedMetadata) patch.metadata = mergedMetadata

  const { error: updateError } = await supabase.from("visitors").update(patch).eq("id", id)
  if (updateError) throw updateError

  postHogIdentifyFromVisitorRecord({
    id,
    name: existing.name,
    email: (patch.email as string | undefined) ?? existing.email,
    phone: (patch.phone as string | undefined) ?? existing.phone,
    metadata: (patch.metadata as Record<string, unknown> | undefined) ?? existingMeta,
  })
}