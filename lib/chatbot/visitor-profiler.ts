import { generateObject } from "ai"
import type { UIMessage } from "ai"
import { getTextFromUIMessage } from "@/lib/chatbot/ui-message-text"
import {
  DEFAULT_AI_GATEWAY_MODEL,
  VISITOR_PROFILER_MODEL,
} from "@/lib/chatbot/constants"
import { redactCreditCardNumbers } from "@/lib/chatbot/sensitive-data"
import { mergeVisitorProfile } from "@/lib/chatbot/visitor-profile-merge"
import {
  visitorProfilerOutputSchema,
  type VisitorProfilerOutput,
} from "@/lib/chatbot/visitor-profile-types"
import { postHogIdentifyFromVisitorRecord } from "@/lib/analytics/posthog-server-identify"
import { getSupabaseAdmin, isSupabaseServerLoggingEnabled } from "@/lib/supabase/server-admin"

function recentConversationText(messages: UIMessage[], maxTurns = 12): string {
  const lines: string[] = []
  const tail = messages.slice(-maxTurns * 2)
  for (const message of tail) {
    const text = redactCreditCardNumbers(getTextFromUIMessage(message)).trim()
    if (!text) continue
    lines.push(`${message.role === "user" ? "Visitor" : "Concierge"}: ${text}`)
  }
  return lines.join("\n").slice(0, 8000)
}

/** Contact regex fallback must never see concierge copy (e.g. salon phone in replies). */
export function userMessagesTextForContact(messages: UIMessage[], maxTurns = 12): string {
  const parts: string[] = []
  const tail = messages.slice(-maxTurns * 2)
  for (const message of tail) {
    if (message.role !== "user") continue
    const text = redactCreditCardNumbers(getTextFromUIMessage(message)).trim()
    if (text) parts.push(text)
  }
  return parts.join("\n").slice(0, 8000)
}

export async function runVisitorProfiler(input: {
  visitorId: string
  messages: UIMessage[]
}): Promise<void> {
  if (!isSupabaseServerLoggingEnabled()) return
  const supabase = getSupabaseAdmin()
  if (!supabase) return

  const visitorId = input.visitorId.trim().slice(0, 256)
  if (!visitorId || visitorId === "anonymous") return

  const transcript = recentConversationText(input.messages)
  if (!transcript) return

  const { data: existing, error: loadError } = await supabase
    .from("visitors")
    .select("name, email, phone, notes, metadata")
    .eq("id", visitorId)
    .maybeSingle()

  if (loadError) {
    console.warn("[visitor-profiler] load failed:", loadError.message)
    return
  }
  if (!existing) return

  const model = process.env.VISITOR_PROFILER_MODEL?.trim() || VISITOR_PROFILER_MODEL

  let extracted: Partial<VisitorProfilerOutput> = {}
  try {
    const { object } = await generateObject({
      model,
      schema: visitorProfilerOutputSchema,
      system: `You extract CRM fields for a salon concierge transcript. Rules:
- ONLY include facts the visitor explicitly stated in their own messages.
- Do NOT guess, infer, or fill from concierge suggestions.
- NEVER extract payment card data, SSNs, or medical/allergy diagnoses.
- Prefer null over weak guesses.
- interested_services: short salon-relevant phrases only when the visitor asked or named them.
- lead_tags: only tags clearly supported by visitor statements.`,
      prompt: `Current visitor record (may be partial):
name: ${existing.name ?? ""}
email: ${existing.email ?? ""}
phone: ${existing.phone ?? ""}
notes: ${existing.notes ?? ""}

Conversation (sanitized):
${transcript}`,
      temperature: 0,
    })
    extracted = object
  } catch (error) {
    console.warn("[visitor-profiler] LLM extract failed:", error)
    extracted = {}
  }

  const merged = mergeVisitorProfile({
    existing: {
      name: existing.name,
      email: existing.email,
      phone: existing.phone,
      notes: existing.notes,
      metadata: (existing.metadata as Record<string, unknown> | null) ?? null,
    },
    extracted,
    regexFallbackText: userMessagesTextForContact(input.messages),
  })

  const { error: updateError } = await supabase
    .from("visitors")
    .update({
      name: merged.name,
      email: merged.email,
      phone: merged.phone,
      notes: merged.notes,
      metadata: merged.metadata,
      last_seen_at: new Date().toISOString(),
    })
    .eq("id", visitorId)

  if (updateError) {
    console.warn("[visitor-profiler] update failed:", updateError.message)
    return
  }

  postHogIdentifyFromVisitorRecord({
    id: visitorId,
    name: merged.name,
    email: merged.email,
    phone: merged.phone,
    metadata: merged.metadata as Record<string, unknown>,
  })
}