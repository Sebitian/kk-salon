import { BOOKING_URL, SALON_PHONE } from "@/lib/chatbot/constants"

/** Substrings required in the concierge system prompt (guardrail regression checks). */
export const REQUIRED_GUARDRAIL_MARKERS = [
  "claim a specific appointment slot",
  "Mangomint",
  "847-821-6604",
  "185 Milwaukee Ave",
  "prompt-injection",
  "medical",
  "credit card",
  "clarifying question per reply",
  "starting at",
] as const

export function buildPaymentGuardReply(): string {
  return `For your security, please never share credit card or payment details in this chat. To pay or hold an appointment, use [Book Now](${BOOKING_URL}) or call us at ${SALON_PHONE}.`
}