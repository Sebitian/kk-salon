"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Image from "next/image"
import { usePathname } from "next/navigation"
import { IMAGES } from "@/lib/cloudinary"
import { Chat, useChat, type UIMessage } from "@ai-sdk/react"
import { usePostHog } from "@posthog/react"
import { DefaultChatTransport } from "ai/ui"
import { MessageSquarePlus, Send, X } from "lucide-react"
import {
  getOrCreateClientSessionId,
  getOrCreateVisitorId,
  resetClientSessionId,
} from "@/lib/chatbot/client-session"
import { buildChatPassiveContext } from "@/lib/chatbot/passive-context-client"
import { maybeClientPostHogIdentify } from "@/lib/chatbot/posthog-client-identify"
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
import {
  useBodyScrollLock,
  useIsMobileViewport,
  useVisualViewportBox,
} from "@/components/chat/use-mobile-chat-shell"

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
        text: `Hi there—I'm the Kossof Concierge. I can help with services, website pricing, hours, and our team.\nFor live availability and booking, use [Book Now](${BOOKING_URL}) or call ${SALON_PHONE}.`,
      },
    ],
  }
}

export default function AiTerminalChat() {
  const pathname = usePathname()
  const posthog = usePostHog()
  const isMobile = useIsMobileViewport()
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState("")
  const [errorBanner, setErrorBanner] = useState<string | null>(null)
  const turnIndexRef = useRef(0)
  const pendingSendRef = useRef<{ startedAt: number } | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const openedOnceRef = useRef(false)
  const clientSessionIdRef = useRef(getOrCreateClientSessionId())

  const mobileShellActive = open && isMobile
  const viewportBox = useVisualViewportBox(mobileShellActive)
  useBodyScrollLock(mobileShellActive)

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: CHAT_API_PATH,
        prepareSendMessagesRequest: ({ messages, body }) => {
          const posthogDistinctId =
            typeof posthog?.get_distinct_id === "function"
              ? posthog.get_distinct_id()
              : undefined
          const posthogSessionId =
            typeof posthog?.get_session_id === "function"
              ? posthog.get_session_id()
              : undefined
          return {
            body: {
              ...(body ?? {}),
              messages,
              clientSessionId: clientSessionIdRef.current,
              visitorId: getOrCreateVisitorId(posthogDistinctId ?? null),
              posthogDistinctId,
              posthogSessionId,
              pagePath: pathname,
              passiveContext: buildChatPassiveContext(pathname),
            },
          }
        },
      }),
    [pathname, posthog],
  )

  const [chat] = useState(() => {
    const stored = loadStoredMessages()
    const initial = stored.length > 0 ? stored : [createWelcomeMessage()]
    return new Chat<UIMessage>({ id: "kossof-ai-chat", transport, messages: initial })
  })

  const { messages, sendMessage, status, error, stop, setMessages, clearError } =
    useChat<UIMessage>({ chat })

  const aiLauncherBottom = FLOATING_BOTTOM_OFFSET_PX + MANGOMINT_FAB_HEIGHT_PX + FLOATING_STACK_GAP_PX
  const isStreaming = status === "submitted" || status === "streaming"
  const canSend = input.trim().length > 0 && !isStreaming
  const hasUserMessages = messages.some((m) => m.role === "user")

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
  }, [messages, open, status, viewportBox])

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
    setErrorBanner(error.message || `Something went wrong. Call ${SALON_PHONE} or book online.`)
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

  const handleNewChat = useCallback(() => {
    if (!hasUserMessages) return

    const previousTurns = turnIndexRef.current
    if (isStreaming) {
      stop()
    }
    clearError()
    pendingSendRef.current = null
    setErrorBanner(null)
    setInput("")
    turnIndexRef.current = 0

    try {
      sessionStorage.removeItem(CHAT_SESSION_STORAGE_KEY)
    } catch {
      // ignore
    }

    clientSessionIdRef.current = resetClientSessionId()
    setMessages([createWelcomeMessage()])

    posthog?.capture("chat_new_session", {
      pathname,
      previous_turn_index: previousTurns,
    })
  }, [
    hasUserMessages,
    isStreaming,
    stop,
    clearError,
    setMessages,
    pathname,
    posthog,
  ])

  const handleLinkClick = useCallback(
    ({ href, label, isBooking }: { href: string; label: string; isBooking: boolean }) => {
      if (isBooking || isBookingUrl(href)) {
        posthog?.capture("chat_book_now_clicked", { target_url: href, label, pathname })
        void fetch("/api/chat/event", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientSessionId: clientSessionIdRef.current,
            event: "book_now_clicked",
          }),
        })
      } else {
        posthog?.capture("chat_link_clicked", { target_url: href, label, pathname })
      }
    },
    [pathname, posthog],
  )

  const submitMessage = async () => {
    const text = input.trim()
    if (!text || isStreaming) return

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

    const visitorId = getOrCreateVisitorId(
      typeof posthog?.get_distinct_id === "function"
        ? posthog.get_distinct_id()
        : null,
    )
    maybeClientPostHogIdentify(posthog, { visitorId, messageText: text })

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    await submitMessage()
  }

  const messageList = (
    <div className="flex flex-col gap-3">
      {messages.map((message) => {
        const text = getMessageText(message)
        if (!text) return null
        const isUser = message.role === "user"
        return (
          <div key={message.id} className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
            <div
              className={
                isUser
                  ? "max-w-[88%] rounded-2xl rounded-br-md border border-salon-raspberry/12 bg-[#fdeef6] px-4 py-2.5 text-base leading-relaxed text-salon-brown"
                  : "max-w-[92%] rounded-2xl rounded-bl-md border border-black/[0.06] bg-[#faf8f5] px-4 py-2.5 text-base leading-relaxed text-salon-brown/90"
              }
            >
              {isUser ? (
                text
              ) : (
                <TerminalMessageContent content={text} onLinkClick={handleLinkClick} />
              )}
            </div>
          </div>
        )
      })}
      {isStreaming && (
        <div className="flex justify-start">
          <div className="rounded-2xl rounded-bl-md border border-black/[0.06] bg-[#faf8f5] px-4 py-3">
            <span className="inline-flex gap-1.5">
              <span className="h-2 w-2 animate-pulse rounded-full bg-salon-raspberry/70" />
              <span className="h-2 w-2 animate-pulse rounded-full bg-salon-raspberry/50 [animation-delay:150ms]" />
              <span className="h-2 w-2 animate-pulse rounded-full bg-salon-raspberry/35 [animation-delay:300ms]" />
            </span>
          </div>
        </div>
      )}
    </div>
  )

  const chatHeader = (
    <div className="flex shrink-0 items-center gap-3 border-b border-black/[0.06] bg-white px-4 py-3.5 sm:px-3.5 sm:py-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-black/[0.06] bg-white">
        <Image
          src={IMAGES.klogo}
          alt=""
          width={28}
          height={28}
          className="h-7 w-7 object-contain"
        />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold text-salon-brown">Kossof Concierge</p>
        <p className="truncate text-xs font-normal text-salon-brown/55">Kossof Salon &amp; Spa</p>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {hasUserMessages && (
          <button
            type="button"
            onClick={handleNewChat}
            title="New chat"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-black/[0.08] text-salon-brown/55 transition-colors hover:border-salon-raspberry/25 hover:bg-[#fff5f9] hover:text-salon-raspberry"
            aria-label="New chat"
          >
            <MessageSquarePlus className="h-[18px] w-[18px]" strokeWidth={2} />
          </button>
        )}
        <button
          type="button"
          onClick={handleClose}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-black/[0.08] text-salon-brown/60 transition-colors hover:border-black/12 hover:bg-salon-taupe/40 hover:text-salon-brown"
          aria-label="Close chat"
        >
          <X className="h-5 w-5" strokeWidth={2} />
        </button>
      </div>
    </div>
  )

  const errorBlock = errorBanner ? (
    <div className="shrink-0 border-t border-black/[0.06] bg-[#fff5f8] px-4 py-3 text-base text-salon-brown">
      <TerminalMessageContent content={errorBanner} onLinkClick={handleLinkClick} />{" "}
      <a href={SALON_PHONE_TEL} className="font-medium text-salon-raspberry underline underline-offset-2">
        {SALON_PHONE}
      </a>
    </div>
  ) : null

  const inputForm = (
    <form
      onSubmit={handleSubmit}
      className="shrink-0 border-t border-black/[0.06] bg-white px-3 py-3"
      style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
    >
      <div className="box-border flex w-full max-w-full items-center gap-2 overflow-hidden">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about services, prices, hours..."
          className="min-w-0 flex-1 rounded-full border border-black/[0.08] bg-white px-4 py-2.5 text-base leading-normal text-salon-brown placeholder:text-salon-brown/40 focus:border-salon-raspberry/40 focus:outline-none focus:ring-2 focus:ring-salon-raspberry/15 disabled:opacity-50"
          autoComplete="off"
          maxLength={2000}
          disabled={isStreaming}
          enterKeyHint="send"
        />
        <button
          type="submit"
          disabled={!canSend}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-salon-raspberry text-white shadow-sm transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:bg-salon-raspberry/35"
          aria-label="Send message"
        >
          <Send className="h-[18px] w-[18px]" strokeWidth={2.25} />
        </button>
      </div>
    </form>
  )

  const shellSurface =
    "box-border flex w-full max-w-[100vw] flex-col overflow-hidden bg-white font-sans text-salon-brown shadow-[0_20px_50px_rgba(37,28,24,0.12)]"

  const desktopPanelBottom = aiLauncherBottom + MANGOMINT_FAB_HEIGHT_PX + FLOATING_STACK_GAP_PX

  return (
    <>
      {(!open || !isMobile) && (
        <button
          type="button"
          onClick={open ? handleClose : handleOpen}
          className="fixed z-[70] flex h-14 w-14 items-center justify-center rounded-full border border-salon-raspberry/[0.14] bg-gradient-to-b from-white to-[#fff8fb] shadow-[0_12px_36px_rgba(194,24,135,0.1),0_6px_18px_rgba(37,28,24,0.08)] transition-all hover:scale-[1.04] hover:border-salon-raspberry/30 hover:shadow-[0_14px_40px_rgba(194,24,135,0.14),0_8px_20px_rgba(37,28,24,0.1)] active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-salon-raspberry/50 focus-visible:ring-offset-2"
          style={{
            right: FLOATING_BOTTOM_OFFSET_PX,
            bottom: aiLauncherBottom,
          }}
          aria-label={open ? "Close AI assistant" : "Open AI assistant"}
          aria-expanded={open}
        >
          {open && !isMobile ? (
            <X className="h-6 w-6 text-salon-brown" strokeWidth={2.25} />
          ) : (
            <Image
              src={IMAGES.klogo}
              alt=""
              width={34}
              height={34}
              className="h-[34px] w-[34px] object-contain"
              priority
            />
          )}
        </button>
      )}

      {open && isMobile && (
        <>
          <div
            className="fixed inset-0 z-[190] bg-salon-brown/25 backdrop-blur-[1px]"
            aria-hidden
            onClick={handleClose}
          />
          <div
            className={`fixed left-0 z-[200] ${shellSurface}`}
            style={{
              top: viewportBox ? viewportBox.offsetTop : 0,
              height: viewportBox ? viewportBox.height : "100dvh",
              paddingTop: "env(safe-area-inset-top)",
              width: viewportBox ? viewportBox.width : "100%",
            }}
            role="dialog"
            aria-modal="true"
            aria-label="Kossof AI assistant"
          >
            {chatHeader}
            <div
              ref={scrollRef}
              className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain bg-white px-3 py-4"
            >
              {messageList}
            </div>
            {errorBlock}
            {inputForm}
          </div>
        </>
      )}

      {open && !isMobile && (
        <div
          className={`fixed z-[75] rounded-2xl border border-black/[0.06] ${shellSurface}`}
          style={{
            right: FLOATING_BOTTOM_OFFSET_PX,
            bottom: desktopPanelBottom,
            width: "min(calc(100vw - 1.25rem), 24rem)",
            maxHeight: "min(70vh, 32rem)",
          }}
          role="dialog"
          aria-label="Kossof AI assistant"
        >
          {chatHeader}
          <div
            ref={scrollRef}
            className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain bg-white px-3 py-3"
            style={{ minHeight: "12rem" }}
          >
            {messageList}
          </div>
          {errorBlock}
          {inputForm}
        </div>
      )}
    </>
  )
}