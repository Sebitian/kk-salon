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
  SALON_PHONE,
} from "@/lib/chatbot/constants"
import { buildPaymentGuardReply } from "@/lib/chatbot/prompt-guardrails"
import { sanitizePostHogId } from "@/lib/analytics/posthog-metadata"
import { sanitizePassiveContext } from "@/lib/chatbot/passive-context"
import { createStaticAssistantStreamResponse } from "@/lib/chatbot/static-assistant-stream"
import { getLatestUserText } from "@/lib/chatbot/ui-message-text"
import { checkCompositeRateLimit } from "@/lib/chatbot/rate-limit"
import {
  containsLikelyCreditCard,
  redactCreditCardNumbers,
} from "@/lib/chatbot/sensitive-data"
import { runVisitorProfiler } from "@/lib/chatbot/visitor-profiler"
import {
  isValidClientSessionId,
  logChatAssistantTurn,
  logChatUserTurn,
} from "@/lib/supabase/chat-log"

export const maxDuration = 30

type ChatRequestBody = {
  messages?: UIMessage[]
  clientSessionId?: string
  visitorId?: string
  pagePath?: string
  passiveContext?: unknown
  posthogDistinctId?: string
  posthogSessionId?: string
}

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown"
  return request.headers.get("x-real-ip") || "unknown"
}

function friendlyFallbackResponse(
  message: string,
  status = 503,
): Response {
  return Response.json({ error: message }, { status })
}

export async function POST(request: Request) {
  const ip = getClientIp(request)

  let body: ChatRequestBody
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 })
  }

  const clientSessionId =
    body.clientSessionId && isValidClientSessionId(body.clientSessionId)
      ? body.clientSessionId
      : null

  const rate = checkCompositeRateLimit(ip, clientSessionId)
  if (!rate.allowed) {
    return Response.json(
      {
        error: `Too many requests. Please call ${SALON_PHONE} or use Book Now on our site.`,
      },
      {
        status: 429,
        headers: rate.retryAfterSec
          ? { "Retry-After": String(rate.retryAfterSec) }
          : undefined,
      },
    )
  }

  const messages = body.messages ?? []
  const userTurns = messages.filter((m) => m.role === "user").length
  if (userTurns > MAX_TURNS_PER_SESSION) {
    return Response.json(
      {
        error: `Session limit reached (${MAX_TURNS_PER_SESSION} messages). Please call ${SALON_PHONE} or use Book Now.`,
      },
      { status: 400 },
    )
  }

  const latestRaw = getLatestUserText(messages).trim()
  if (!latestRaw) {
    return Response.json({ error: "Message cannot be empty." }, { status: 400 })
  }
  if (latestRaw.length > MAX_MESSAGE_LENGTH) {
    return Response.json(
      { error: `Message is too long (max ${MAX_MESSAGE_LENGTH} characters).` },
      { status: 400 },
    )
  }

  const passiveFromBody = sanitizePassiveContext({
    pagePath: body.pagePath,
    ...(body.passiveContext && typeof body.passiveContext === "object"
      ? body.passiveContext
      : {}),
  })
  const passiveContext = passiveFromBody ?? {
    pagePath: (body.pagePath ?? "/").slice(0, 512),
  }

  const visitorId = (body.visitorId ?? "anonymous").slice(0, 256)
  const posthog = {
    distinctId: sanitizePostHogId(body.posthogDistinctId),
    sessionId: sanitizePostHogId(body.posthogSessionId),
  }
  const model = process.env.AI_GATEWAY_MODEL?.trim() || DEFAULT_AI_GATEWAY_MODEL
  const requestStartedAt = Date.now()

  const logContent = redactCreditCardNumbers(latestRaw)
  let supabaseSessionId: string | null = null
  if (clientSessionId) {
    supabaseSessionId = await logChatUserTurn({
      clientSessionId,
      visitorId,
      pagePath: passiveContext.pagePath,
      userAgent: request.headers.get("user-agent"),
      userContent: logContent,
      passiveContext,
      posthog,
    })
  }

  if (containsLikelyCreditCard(latestRaw)) {
    const paymentReply = buildPaymentGuardReply()
    if (supabaseSessionId) {
      await logChatAssistantTurn({
        sessionId: supabaseSessionId,
        content: paymentReply,
        model: "guardrail/payment",
        latencyMs: Date.now() - requestStartedAt,
      })
    }
    return createStaticAssistantStreamResponse(paymentReply, messages)
  }

  try {
    const result = streamText({
      model,
      system: buildChatSystemPrompt(),
      messages: await convertToModelMessages(messages),
      onEnd: async ({ text }) => {
        if (supabaseSessionId && text?.trim()) {
          await logChatAssistantTurn({
            sessionId: supabaseSessionId,
            content: text,
            model,
            latencyMs: Date.now() - requestStartedAt,
          })
        }
        if (visitorId && visitorId !== "anonymous") {
          void runVisitorProfiler({ visitorId, messages }).catch(() => undefined)
        }
      },
    })

    return createUIMessageStreamResponse({
      stream: toUIMessageStream({ stream: result.stream }),
      headers: {
        "X-Chat-Model": model,
      },
    })
  } catch {
    return friendlyFallbackResponse(
      `Our assistant is temporarily unavailable. Please call ${SALON_PHONE} or use Book Now on our site.`,
      503,
    )
  }
}