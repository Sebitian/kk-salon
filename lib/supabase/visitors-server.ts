import type { SupabaseClient } from "@supabase/supabase-js"
import {
  extractEmailFromText,
  extractUsPhoneFromText,
} from "@/lib/chatbot/extract-contact"
import { visitorLabelFromId } from "@/lib/supabase/visitor-label"

export async function upsertVisitorFromChat(
  supabase: SupabaseClient,
  visitorId: string,
  userContent: string,
): Promise<void> {
  const id = visitorId.trim().slice(0, 256)
  if (!id || id === "anonymous") return

  const now = new Date().toISOString()
  const label = visitorLabelFromId(id)
  const extractedEmail = extractEmailFromText(userContent)
  const extractedPhone = extractUsPhoneFromText(userContent)

  const { data: existing, error: selectError } = await supabase
    .from("visitors")
    .select("id, name, email, phone, notes")
    .eq("id", id)
    .maybeSingle()

  if (selectError) throw selectError

  if (!existing) {
    const { error: insertError } = await supabase.from("visitors").insert({
      id,
      label,
      email: extractedEmail,
      phone: extractedPhone,
      first_seen_at: now,
      last_seen_at: now,
    })
    if (insertError) throw insertError
    return
  }

  const patch: Record<string, string> = { last_seen_at: now }
  if (extractedEmail && !existing.email) patch.email = extractedEmail
  if (extractedPhone && !existing.phone) patch.phone = extractedPhone

  const { error: updateError } = await supabase.from("visitors").update(patch).eq("id", id)
  if (updateError) throw updateError
}