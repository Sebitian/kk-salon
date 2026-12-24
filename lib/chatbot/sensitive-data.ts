const CARD_CANDIDATE_RE = /\b(?:\d[ -]*?){13,19}\b/g

function digitsOnly(value: string): string {
  return value.replace(/\D/g, "")
}

/** Luhn check for 13–19 digit card numbers. */
export function isLuhnValid(cardDigits: string): boolean {
  if (!/^\d{13,19}$/.test(cardDigits)) return false
  let sum = 0
  let alternate = false
  for (let i = cardDigits.length - 1; i >= 0; i--) {
    let n = Number(cardDigits[i])
    if (alternate) {
      n *= 2
      if (n > 9) n -= 9
    }
    sum += n
    alternate = !alternate
  }
  return sum % 10 === 0
}

export function containsLikelyCreditCard(text: string): boolean {
  const matches = text.match(CARD_CANDIDATE_RE)
  if (!matches) return false
  for (const match of matches) {
    const digits = digitsOnly(match)
    if (digits.length >= 13 && digits.length <= 19 && isLuhnValid(digits)) {
      return true
    }
  }
  return false
}

export function redactCreditCardNumbers(text: string): string {
  return text.replace(CARD_CANDIDATE_RE, (match) => {
    const digits = digitsOnly(match)
    if (digits.length >= 13 && digits.length <= 19 && isLuhnValid(digits)) {
      return "[REDACTED_CARD]"
    }
    return match
  })
}