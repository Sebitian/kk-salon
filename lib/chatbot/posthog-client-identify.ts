import {
  extractEmailFromText,
  extractUsPhoneFromText,
} from "@/lib/chatbot/extract-contact"

type PostHogLike = {
  identify?: (distinctId: string, properties?: Record<string, unknown>) => void
}

export function maybeClientPostHogIdentify(
  posthog: PostHogLike | null | undefined,
  input: {
    visitorId: string
    messageText: string
    profileName?: string | null
  },
): void {
  if (!posthog?.identify) return

  const email = extractEmailFromText(input.messageText)
  const phone = extractUsPhoneFromText(input.messageText)
  const name = input.profileName?.trim() || undefined
  const distinctId = email || phone || (name ? input.visitorId : null)
  if (!distinctId) return

  posthog.identify(distinctId, {
    email: email ?? undefined,
    phone: phone ?? undefined,
    name,
    visitor_id: input.visitorId,
  })
}