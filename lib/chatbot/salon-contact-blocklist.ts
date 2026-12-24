const BLOCKED_PHONE_DIGITS = new Set(["8478216604", "18478216604"])
const SALON_EMAIL_DOMAIN = "kossofsalonspa.com"

export function phoneDigitsOnly(value: string): string {
  let digits = value.replace(/\D/g, "")
  if (digits.length === 11 && digits.startsWith("1")) digits = digits.slice(1)
  return digits
}

export function isBlocklistedSalonPhone(phone: string | null | undefined): boolean {
  if (!phone?.trim()) return false
  const digits = phoneDigitsOnly(phone)
  return BLOCKED_PHONE_DIGITS.has(digits) || BLOCKED_PHONE_DIGITS.has(`1${digits}`)
}

export function isBlocklistedSalonEmail(email: string | null | undefined): boolean {
  if (!email?.trim()) return false
  const lower = email.trim().toLowerCase()
  const at = lower.lastIndexOf("@")
  if (at === -1) return false
  const domain = lower.slice(at + 1)
  return domain === SALON_EMAIL_DOMAIN || domain.endsWith(`.${SALON_EMAIL_DOMAIN}`)
}

export function sanitizeSalonContactEmail(email: string | null | undefined): string | null {
  if (!email?.trim()) return null
  const normalized = email.trim().toLowerCase()
  if (isBlocklistedSalonEmail(normalized)) return null
  return normalized
}

export function sanitizeSalonContactPhone(phone: string | null | undefined): string | null {
  if (!phone?.trim()) return null
  const trimmed = phone.trim()
  if (isBlocklistedSalonPhone(trimmed)) return null
  return trimmed
}