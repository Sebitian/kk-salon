const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/

/** First plausible email in free text (lowercased). */
export function extractEmailFromText(text: string): string | null {
  const match = text.match(EMAIL_RE)
  return match ? match[0].toLowerCase() : null
}

const US_PHONE_CANDIDATE_RE =
  /(?:\+?1[\s.-]?)?(?:\(\s*[2-9]\d{2}\s*\)|[2-9]\d{2})[\s.-]?[2-9]\d{2}[\s.-]?\d{4}\b/

function digitsOnly(value: string): string {
  return value.replace(/\D/g, "")
}

/** Normalize US numbers to (XXX) XXX-XXXX when 10 or 11 digits (leading 1). */
export function extractUsPhoneFromText(text: string): string | null {
  const match = text.match(US_PHONE_CANDIDATE_RE)
  if (!match) return null
  let digits = digitsOnly(match[0])
  if (digits.length === 11 && digits.startsWith("1")) digits = digits.slice(1)
  if (digits.length !== 10) return null
  if (digits[0] === "0" || digits[0] === "1") return null
  if (digits[3] === "0" || digits[3] === "1") return null
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
}