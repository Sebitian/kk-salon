import { describe, expect, it } from "vitest"
import { REQUIRED_GUARDRAIL_MARKERS } from "@/lib/chatbot/prompt-guardrails"
import { buildChatSystemPrompt } from "@/lib/chatbot/system-prompt"

describe("buildChatSystemPrompt guardrails", () => {
  it("includes required guardrail markers", () => {
    const prompt = buildChatSystemPrompt()
    for (const marker of REQUIRED_GUARDRAIL_MARKERS) {
      expect(prompt.toLowerCase()).toContain(marker.toLowerCase())
    }
  })
})