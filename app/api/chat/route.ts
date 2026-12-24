import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from "ai"
import { buildChatSystemPrompt } from "@/lib/chatbot/system-prompt"
import {
  DEFAULT_AI_GATEWAY_MODEL,
  MAX_MESSAGE_LENGTH,
  MAX_TURNS_PER_SESSION,
} from "@/lib/chatbot/constants"
import { isValidClientSessionId, logChatAssistantTurn, logChatUserTurn } from "@/lib/supabase/chat-log"
import { checkRateLimit } from "@/lib/chatbot/rate-limit"

export const maxDuration = 30

type ChatRequestBody = {
  messages?: UIMessage[]
  clientSessionId?: string
  visitorId?: string
  pagePath?: string
}

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown"
  return request.headers.get("x-real-ip") || "unknown"
}

function getLatestUserText(messages: UIMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i]
    if (message.role !== "user") continue
    return message.parts
      .filter((p): p is { type: "text"; text: string } => p.type === "text")
      .map((p) => p.text)
      .join("")
  }
  return ""
}

export async function POST(request: Request) {
  const ip = getClientIp(request)
  const rate = checkRateLimit(ip)
  if (!rate.allowed) {
    return Response.json(
      {
        error:
          "Too many requests. Please call 847-821-6604 or book online at https://booking.mangomint.com/kossofsalonspa",
      },
      {
        status: 429,
        headers: rate.retryAfterSec
          ? { "Retry-After": String(rate.retryAfterSec) }
          : undefined,
      },
    )
  }

  let body: ChatRequestBody
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 })
  }

  const messages = body.messages ?? []
  const userTurns = messages.filter((m) => m.role === "user").length
  if (userTurns > MAX_TURNS_PER_SESSION) {
    return Response.json(
      {
        error: `Session limit reached (${MAX_TURNS_PER_SESSION} messages). Please call 847-821-6604 or use Book Now.`,
      },
      { status: 400 },
    )
  }

  const latest = getLatestUserText(messages).trim()
  if (!latest) {
    return Response.json({ error: "Message cannot be empty." }, { status: 400 })
  }
  if (latest.length > MAX_MESSAGE_LENGTH) {
    return Response.json(
      { error: `Message is too long (max ${MAX_MESSAGE_LENGTH} characters).` },
      { status: 400 },
    )
  }

  const model = process.env.AI_GATEWAY_MODEL?.trim() || DEFAULT_AI_GATEWAY_MODEL
  const requestStartedAt = Date.now()

  const clientSessionId =
    body.clientSessionId && isValidClientSessionId(body.clientSessionId)
      ? body.clientSessionId
      : null

  let supabaseSessionId: string | null = null
  if (clientSessionId) {
    supabaseSessionId = await logChatUserTurn({
      clientSessionId,
      visitorId: (body.visitorId ?? "anonymous").slice(0, 256),
      pagePath: (body.pagePath ?? "/").slice(0, 512),
      userAgent: request.headers.get("user-agent"),
      userContent: latest,
    })
  }

  try {
    const result = streamText({
      model,
      system: buildChatSystemPrompt(),
      messages: await convertToModelMessages(messages),
      onEnd: async ({ text }) => {
        if (!supabaseSessionId || !text?.trim()) return
        await logChatAssistantTurn({
          sessionId: supabaseSessionId,
          content: text,
          model,
          latencyMs: Date.now() - requestStartedAt,
        })
      },
    })

    return createUIMessageStreamResponse({
      stream: toUIMessageStream({ stream: result.stream }),
      headers: {
        "X-Chat-Model": model,
      },
    })
  } catch {
    return Response.json(
      {
        error:
          "Our assistant is temporarily unavailable. Please call 847-821-6604 or book at https://booking.mangomint.com/kossofsalonspa",
      },
      { status: 503 },
    )
  }
}