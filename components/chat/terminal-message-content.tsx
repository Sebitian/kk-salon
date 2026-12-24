"use client"

import Link from "next/link"
import type { Components } from "react-markdown"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import type { ReactNode } from "react"
import { BOOKING_URL, SITE_ORIGIN } from "@/lib/chatbot/constants"

export type ChatLinkClickHandler = (payload: {
  href: string
  label: string
  isBooking: boolean
}) => void

const linkClassName =
  "font-medium text-salon-raspberry underline underline-offset-[3px] decoration-salon-raspberry/35 transition-colors hover:text-[#a01570]"

function normalizeHref(raw: string | undefined): string {
  const href = (raw ?? "").trim()
  if (!href) return "#"
  if (href.startsWith("http://") || href.startsWith("https://") || href.startsWith("/")) {
    return href
  }
  return `https://${href}`
}

function plainTextFromChildren(children: ReactNode): string {
  if (typeof children === "string") return children
  if (typeof children === "number") return String(children)
  if (Array.isArray(children)) return children.map(plainTextFromChildren).join("")
  if (children && typeof children === "object" && "props" in children) {
    const props = (children as { props?: { children?: ReactNode } }).props
    return plainTextFromChildren(props?.children)
  }
  return ""
}

export function isBookingUrl(href: string) {
  return href.includes("booking.mangomint.com") || href === BOOKING_URL
}

function createMarkdownComponents(onLinkClick?: ChatLinkClickHandler): Components {
  return {
    p: ({ children }) => <p className="mb-2 last:mb-0 leading-relaxed">{children}</p>,
    strong: ({ children }) => (
      <strong className="font-semibold text-salon-brown">{children}</strong>
    ),
    em: ({ children }) => <em className="italic text-salon-brown/90">{children}</em>,
    ul: ({ children }) => (
      <ul className="mb-2 list-disc space-y-1.5 pl-5 last:mb-0 marker:text-salon-raspberry/70">
        {children}
      </ul>
    ),
    ol: ({ children }) => (
      <ol className="mb-2 list-decimal space-y-1.5 pl-5 last:mb-0 marker:text-salon-brown/70">
        {children}
      </ol>
    ),
    li: ({ children }) => <li className="leading-relaxed pl-0.5">{children}</li>,
    a: ({ href, children }) => {
      const normalized = normalizeHref(href)
      const label = plainTextFromChildren(children) || normalized
      const isBooking = isBookingUrl(normalized)
      const isInternalPath = normalized.startsWith("/")
      const isInternalSite =
        isInternalPath || normalized.startsWith(SITE_ORIGIN)

      const handleClick = () => {
        onLinkClick?.({ href: normalized, label, isBooking })
      }

      if (isInternalPath) {
        return (
          <Link href={normalized} className={linkClassName} onClick={handleClick}>
            {children}
          </Link>
        )
      }

      return (
        <a
          href={normalized}
          className={linkClassName}
          target={isBooking || !isInternalSite ? "_blank" : undefined}
          rel={isBooking || !isInternalSite ? "noopener noreferrer" : undefined}
          onClick={handleClick}
        >
          {children}
        </a>
      )
    },
  }
}

export function TerminalMessageContent({
  content,
  onLinkClick,
}: {
  content: string
  onLinkClick?: ChatLinkClickHandler
}) {
  const components = createMarkdownComponents(onLinkClick)

  return (
    <div className="chat-markdown break-words text-left [overflow-wrap:anywhere] [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {content}
      </ReactMarkdown>
    </div>
  )
}