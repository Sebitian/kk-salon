import { describe, expect, it } from "vitest"
import { mergeVisitorProfile } from "@/lib/chatbot/visitor-profile-merge"

describe("mergeVisitorProfile", () => {
  it("dedupes services and tags case-insensitively", () => {
    const merged = mergeVisitorProfile({
      existing: {
        name: null,
        email: null,
        phone: null,
        notes: null,
        metadata: { interested_services: ["Blowout"], lead_tags: ["new_client"] },
      },
      extracted: {
        interested_services: ["blowout", "Balayage"],
        lead_tags: ["NEW_CLIENT", "callback_requested"],
      },
    })
    expect(merged.metadata.interested_services).toEqual(["Blowout", "Balayage"])
    expect(merged.metadata.lead_tags).toEqual(["new_client", "callback_requested"])
  })

  it("respects manual_fields and keeps staff-edited email", () => {
    const merged = mergeVisitorProfile({
      existing: {
        name: "Stella",
        email: "stella@example.com",
        phone: null,
        notes: "VIP",
        metadata: { manual_fields: ["email", "name", "notes"] },
      },
      extracted: {
        email: "other@example.com",
        name: "Someone Else",
      },
      regexFallbackText: "call other@example.com",
    })
    expect(merged.email).toBe("stella@example.com")
    expect(merged.name).toBe("Stella")
    expect(merged.notes).toBe("VIP")
  })

  it("upgrades anonymous to known from explicit extracted phone", () => {
    const merged = mergeVisitorProfile({
      existing: { name: null, email: null, phone: null, notes: null, metadata: {} },
      extracted: { phone: "(847) 555-0100" },
    })
    expect(merged.phone).toBe("(847) 555-0100")
  })

  it("ignores empty extracted strings", () => {
    const merged = mergeVisitorProfile({
      existing: { name: "Ann", email: null, phone: null, notes: null, metadata: {} },
      extracted: { name: "   ", email: null },
    })
    expect(merged.name).toBe("Ann")
  })
})