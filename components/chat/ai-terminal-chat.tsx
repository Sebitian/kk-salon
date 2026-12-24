"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Image from "next/image"
import { usePathname } from "next/navigation"
import { Chat, useChat, type UIMessage } from "@ai-sdk/react"
import { usePostHog } from "@posthog/react"
import { DefaultChatTransport } from "ai/ui"
import { X } from "lucide-react"
import {
  BOOKING_URL,
  CHAT_API_PATH,
  CHAT_SESSION_STORAGE_KEY,
  FLOATING_BOTTOM_OFFSET_PX,
  MANGOMINT_FAB_HEIGHT_PX,
  FLOATING_STACK_GAP_PX,
  DEFAULT_AI_GATEWAY_MODEL,
  SALON_PHONE,
  SALON_PHONE_TEL,
} from "@/lib/chatbot/constants"
import { inferFunnelStage, inferTopicCategory } from "@/lib/chatbot/infer-chat-metadata"
import { TerminalMessageContent, isBookingUrl } from "@/components/chat/terminal-message-content"

const WELCOME_ID = "welcome"

function loadStoredMessages(): UIMessage[] {
  if (typeof window === "undefined") return []
  try {
    const raw = sessionStorage.getItem(CHAT_SESSION_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as UIMessage[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function getMessageText(message: UIMessage): string {
  return message.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join("")
}

function createWelcomeMessage(): UIMessage {
  return {
    id: WELCOME_ID,
    role: "assistant",
    parts: [
      {
        type: "text",
        text: `kossof@spa — AI concierge (read-only)\nType a question about services, pricing on our website, hours, or team.\nFor live booking & availability → [Book Now](${BOOKING_URL}) or call ${SALON_PHONE}.`,
      },
    ],
  }
}

export default function AiTerminalChat() {
  const pathname = usePathname()
  const posthog = usePostHog()
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState("")
  const [errorBanner, setErrorBanner] = useState<string | null>(null)
  const turnIndexRef = useRef(0)
  const pendingSendRef = useRef<{ startedAt: number } | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const openedOnceRef = useRef(false)

  const transport = useMemo(() => new DefaultChatTransport({ api: CHAT_API_PATH }), [])

  const [chat] = useState(() => {
    const stored = loadStoredMessages()
    const initial = stored.length > 0 ? stored : [createWelcomeMessage()]
    return new Chat<UIMessage>({ id: "kossof-ai-chat", transport, messages: initial })
  })

  const { messages, sendMessage, status, error } = useChat<UIMessage>({ chat })

  const aiLauncherBottom = FLOATING_BOTTOM_OFFSET_PX + MANGOMINT_FAB_HEIGHT_PX + FLOATING_STACK_GAP_PX

  useEffect(() => {
    try {
      const persistable = messages.filter((m) => m.id !== WELCOME_ID || messages.length > 1)
      sessionStorage.setItem(CHAT_SESSION_STORAGE_KEY, JSON.stringify(persistable))
    } catch {
      // ignore quota errors
    }
  }, [messages])

  useEffect(() => {
    if (!open) return
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, open, status])

  useEffect(() => {
    if (status !== "ready" || !pendingSendRef.current) return
    const last = [...messages].reverse().find((m) => m.role === "assistant" && m.id !== WELCOME_ID)
    if (!last) return

    const text = getMessageText(last)
    const latency = Date.now() - pendingSendRef.current.startedAt
    posthog?.capture("chat_response_received", {
      model: DEFAULT_AI_GATEWAY_MODEL,
      latency_ms: latency,
      response_length: text.length,
      response_preview: text.slice(0, 160),
      pathname,
    })
    pendingSendRef.current = null
  }, [status, messages, posthog, pathname])

  useEffect(() => {
    if (!error) return
    setErrorBanner(
      error.message ||
        `Something went wrong. Call ${SALON_PHONE} or book online.`,
    )
    pendingSendRef.current = null
  }, [error])

  const handleOpen = useCallback(() => {
    setOpen(true)
    if (!openedOnceRef.current) {
      openedOnceRef.current = true
      posthog?.capture("chat_opened", { pathname })
    }
  }, [pathname, posthog])

  const handleClose = useCallback(() => {
    setOpen(false)
    posthog?.capture("chat_closed", { pathname, turn_index: turnIndexRef.current })
  }, [pathname, posthog])

  const handleLinkClick = useCallback(
    ({ href, label, isBooking }: { href: string; label: string; isBooking: boolean }) => {
      if (isBooking || isBookingUrl(href)) {
        posthog?.capture("chat_book_now_clicked", {
          target_url: href,
          label,
          pathname,
        })
      } else {
        posthog?.capture("chat_link_clicked", {
          target_url: href,
          label,
          pathname,
        })
      }
    },
    [pathname, posthog],
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const text = input.trim()
    if (!text || status === "submitted" || status === "streaming") return

    setErrorBanner(null)
    const turnIndex = turnIndexRef.current + 1
    turnIndexRef.current = turnIndex
    const topic = inferTopicCategory(text)
    const funnelStage = inferFunnelStage(text, topic)

    posthog?.capture("chat_message_sent", {
      message_text: text,
      turn_index: turnIndex,
      pathname,
      topic_category: topic,
      funnel_stage: funnelStage,
    })

    pendingSendRef.current = { startedAt: Date.now() }
    setInput("")

    try {
      await sendMessage({ text })
    } catch {
      setErrorBanner(
        `Our assistant is temporarily unavailable. Call ${SALON_PHONE} or [Book Now](${BOOKING_URL}).`,
      )
      pendingSendRef.current = null
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={open ? handleClose : handleOpen}
        className="fixed z-[70] flex h-14 w-14 items-center justify-center rounded-full bg-white/90 shadow-[0_8px_28px_rgba(0,0,0,0.18)] backdrop-blur-sm transition-transform hover:scale-[1.03] focus:outline-none focus-visible:ring-2 focus-visible:ring-salon-blue/80 focus-visible:ring-offset-2"
        style={{
          right: FLOATING_BOTTOM_OFFSET_PX,
          bottom: aiLauncherBottom,
        }}
        aria-label={open ? "Close AI assistant" : "Open AI assistant"}
        aria-expanded={open}
      >
        {open ? (
          <X className="h-6 w-6 text-[#1a1a1a]" strokeWidth={2.25} />
        ) : (
          <Image
            src="/ai-sparkles-icon-dark.png"
            alt=""
            width={40}
            height={40}
            className="h-10 w-10 object-contain"
            priority
          />
        )}
      </button>

      {open && (
        <div
          className="fixed z-[75] flex w-[min(100vw-1.25rem,24rem)] flex-col overflow-hidden rounded-lg border border-[#2d2d2d] bg-[#0c0c0c] font-mono text-[13px] text-[#e6e6e6] shadow-[0_24px_60px_rgba(0,0,0,0.45)]"
          style={{
            right: FLOATING_BOTTOM_OFFSET_PX,
            bottom: aiLauncherBottom + MANGOMINT_FAB_HEIGHT_PX + FLOATING_STACK_GAP_PX,
            maxHeight: "min(70vh, 32rem)",
          }}
          role="dialog"
          aria-label="Kossof AI assistant"
        >
          <div className="flex items-center gap-2 border-b border-[#2a2a2a] bg-[#141414] px-3 py-2">
            <Image
              src="/ai-sparkles-icon-light.png"
              alt=""
              width={22}
              height={22}
              className="h-[22px] w-[22px] shrink-0 object-contain opacity-90"
            />
            <div className="min-w-0 flex-1 truncate text-[11px] uppercase tracking-[0.14em] text-[#9ca3af]">
              kossof — ai concierge
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="rounded p-1 text-[#9ca3af] hover:bg-[#222] hover:text-white"
              aria-label="Close chat panel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div
            ref={scrollRef}
            className="flex-1 space-y-3 overflow-y-auto px-3 py-3"
            style={{ minHeight: "12rem" }}
          >
            {messages.map((message) => {
              const text = getMessageText(message)
              if (!text) return null
              const isUser = message.role === "user"
              return (
                <div key={message.id} className="leading-relaxed">
                  <div className={isUser ? "text-[#7dd3fc]" : "text-[#a3e635]"}>
                    <span className="select-none text-[#6b7280]">{isUser ? "guest@" : "ai@"}kossof</span>
                    <span className="text-[#4b5563]">:</span>{" "}
                    {isUser ? (
                      <span className="text-[#e5e7eb]">{text}</span>
                    ) : (
                      <TerminalMessageContent content={text} onLinkClick={handleLinkClick} />
                    )}
                  </div>
                </div>
              )
            })}
            {(status === "submitted" || status === "streaming") && (
              <div className="animate-pulse text-[#6b7280]">
                <span className="text-[#a3e635]">ai@kossof</span>
                <span className="text-[#4b5563]">:</span> …
              </div>
            )}
          </div>

          {errorBanner && (
            <div className="border-t border-[#2a2a2a] bg-[#1a1010] px-3 py-2 text-[12px] text-[#fca5a5]">
              <TerminalMessageContent content={errorBanner} onLinkClick={handleLinkClick} />{" "}
              <a href={SALON_PHONE_TEL} className="text-[#7ee787] underline">
                {SALON_PHONE}
              </a>
            </div>
          )}

          <form onSubmit={handleSubmit} className="border-t border-[#2a2a2a] bg-[#101010] px-2 py-2">
            <div className="flex items-center gap-2">
              <span className="shrink-0 select-none text-[#22d3ee]">&gt;</span>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about services, pricing, hours…"
                className="min-w-0 flex-1 bg-transparent py-1 text-[#f3f4f6] placeholder:text-[#6b7280] focus:outline-none"
                autoComplete="off"
                maxLength={2000}
                disabled={status === "submitted" || status === "streaming"}
              />
            </div>
          </form>
        </div>
      )}
    </>
  )
}