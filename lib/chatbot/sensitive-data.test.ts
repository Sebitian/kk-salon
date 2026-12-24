import { describe, expect, it } from "vitest"
import {
  containsLikelyCreditCard,
  isLuhnValid,
  redactCreditCardNumbers,
} from "@/lib/chatbot/sensitive-data"

describe("sensitive-data", () => {
  it("validates Luhn for a test card number", () => {
    expect(isLuhnValid("4242424242424242")).toBe(true)
    expect(isLuhnValid("4242424242424241")).toBe(false)
  })

  it("detects and redacts likely credit card numbers", () => {
    const message = "please charge 4242 4242 4242 4242 thanks"
    expect(containsLikelyCreditCard(message)).toBe(true)
    expect(redactCreditCardNumbers(message)).toContain("[REDACTED_CARD]")
    expect(redactCreditCardNumbers(message)).not.toContain("4242 4242 4242 4242")
  })
})