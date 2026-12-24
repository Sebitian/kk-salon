import type { UIMessage } from "ai"

/** Extract plain text from a Vercel AI SDK v7 UIMessage (parts + legacy content). */
export function getTextFromUIMessage(message: UIMessage): string {
  const parts = message.parts
  if (Array.isArray(parts) && parts.length > 0) {
    const fromParts = parts
      .filter((p): p is { type: "text"; text: string } => p.type === "text")
      .map((p) => p.text)
      .join("")
    if (fromParts.trim()) return fromParts
  }

  const legacy = message as UIMessage & { content?: unknown }
  if (typeof legacy.content === "string") return legacy.content
  return ""
}

export function getLatestUserText(messages: UIMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i]
    if (message.role !== "user") continue
    return getTextFromUIMessage(message)
  }
  return ""
}