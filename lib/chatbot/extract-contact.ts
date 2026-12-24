import {
  isBlocklistedSalonEmail,
  isBlocklistedSalonPhone,
} from "@/lib/chatbot/salon-contact-blocklist"

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g

/** First non-blocklisted email in free text (lowercased). */
export function extractEmailFromText(text: string): string | null {
  for (const match of text.matchAll(EMAIL_RE)) {
    const candidate = match[0].toLowerCase()
    if (!isBlocklistedSalonEmail(candidate)) return candidate
  }
  return null
}

const US_PHONE_CANDIDATE_RE =
  /(?:\+?1[\s.-]?)?(?:\(\s*[2-9]\d{2}\s*\)|[2-9]\d{2})[\s.-]?[2-9]\d{2}[\s.-]?\d{4}\b/

function digitsOnly(value: string): string {
  return value.replace(/\D/g, "")
}

function normalizeUsPhoneMatch(raw: string): string | null {
  let digits = digitsOnly(raw)
  if (digits.length === 11 && digits.startsWith("1")) digits = digits.slice(1)
  if (digits.length !== 10) return null
  if (digits[0] === "0" || digits[0] === "1") return null
  if (digits[3] === "0" || digits[3] === "1") return null
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
}

/** First non-blocklisted US number in free text, normalized to (XXX) XXX-XXXX. */
export function extractUsPhoneFromText(text: string): string | null {
  const re = new RegExp(US_PHONE_CANDIDATE_RE.source, "g")
  for (const match of text.matchAll(re)) {
    const normalized = normalizeUsPhoneMatch(match[0])
    if (normalized && !isBlocklistedSalonPhone(normalized)) return normalized
  }
  return null
}