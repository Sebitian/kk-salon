import type { UIMessage } from "ai"
import { describe, expect, it } from "vitest"
import { mergeVisitorProfile } from "@/lib/chatbot/visitor-profile-merge"
import { userMessagesTextForContact } from "@/lib/chatbot/visitor-profiler"

const emptyExisting = {
  name: null,
  email: null,
  phone: null,
  notes: null,
  metadata: {},
}

describe("visitor contact extraction", () => {
  it("never saves salon phone from assistant-only regex text", () => {
    const merged = mergeVisitorProfile({
      existing: emptyExisting,
      extracted: {},
      regexFallbackText: "Please call (847) 821-6604 for appointments.",
    })
    expect(merged.phone).toBeNull()
  })

  it("blocks salon phone from mistaken LLM extraction", () => {
    const merged = mergeVisitorProfile({
      existing: emptyExisting,
      extracted: { phone: "(847) 821-6604" },
      regexFallbackText: "You can reach me at 847-555-0188",
    })
    expect(merged.phone).toBe("(847) 555-0188")
  })

  it("extracts visitor 847-555-0188 from user message text", () => {
    const merged = mergeVisitorProfile({
      existing: emptyExisting,
      extracted: {},
      regexFallbackText: "My number is 847-555-0188 thanks",
    })
    expect(merged.phone).toBe("(847) 555-0188")
  })

  it("userMessagesTextForContact excludes concierge lines with salon phone", () => {
    const messages = [
      { id: "1", role: "user", parts: [{ type: "text", text: "847-555-0188" }] },
      {
        id: "2",
        role: "assistant",
        parts: [{ type: "text", text: "Call us at (847) 821-6604 anytime." }],
      },
    ] as UIMessage[]

    const userOnly = userMessagesTextForContact(messages)
    expect(userOnly).toContain("847-555-0188")
    expect(userOnly).not.toContain("821-6604")

    const merged = mergeVisitorProfile({
      existing: emptyExisting,
      extracted: { phone: "(847) 821-6604" },
      regexFallbackText: userOnly,
    })
    expect(merged.phone).toBe("(847) 555-0188")
  })
})