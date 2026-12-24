"use client"

import Link from "next/link"
import { BOOKING_URL, SITE_ORIGIN } from "@/lib/chatbot/constants"

type Segment =
  | { kind: "text"; value: string }
  | { kind: "link"; href: string; label: string }

const MARKDOWN_LINK = /\[([^\]]+)\]\(([^)]+)\)/g

function normalizeHref(raw: string): string {
  const href = raw.trim()
  if (href.startsWith("http://") || href.startsWith("https://") || href.startsWith("/")) {
    return href
  }
  return `https://${href}`
}

function parseSegments(content: string): Segment[] {
  const segments: Segment[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null
  const re = new RegExp(MARKDOWN_LINK.source, "g")
  while ((match = re.exec(content))) {
    if (match.index > lastIndex) {
      segments.push({ kind: "text", value: content.slice(lastIndex, match.index) })
    }
    segments.push({
      kind: "link",
      label: match[1],
      href: normalizeHref(match[2]),
    })
    lastIndex = match.index + match[0].length
  }
  if (lastIndex < content.length) {
    segments.push({ kind: "text", value: content.slice(lastIndex) })
  }
  return segments
}

export type ChatLinkClickHandler = (payload: {
  href: string
  label: string
  isBooking: boolean
}) => void

const linkClassName =
  "font-medium text-salon-raspberry underline underline-offset-[3px] decoration-salon-raspberry/35 transition-colors hover:text-[#a01570]"

export function TerminalMessageContent({
  content,
  onLinkClick,
}: {
  content: string
  onLinkClick?: ChatLinkClickHandler
}) {
  const segments = parseSegments(content)

  return (
    <span className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
      {segments.map((segment, index) => {
        if (segment.kind === "text") {
          return <span key={index}>{segment.value}</span>
        }

        const href = segment.href
        const isBooking = href.includes("booking.mangomint.com") || href.includes("mangomint.com")
        const isInternal = href.startsWith("/") || href.startsWith(SITE_ORIGIN)

        const handleClick = () => {
          onLinkClick?.({ href, label: segment.label, isBooking })
        }

        if (isInternal && href.startsWith("/")) {
          return (
            <Link key={index} href={href} className={linkClassName} onClick={handleClick}>
              {segment.label}
            </Link>
          )
        }

        return (
          <a
            key={index}
            href={href}
            className={linkClassName}
            target={isBooking || !isInternal ? "_blank" : undefined}
            rel={isBooking || !isInternal ? "noopener noreferrer" : undefined}
            onClick={handleClick}
          >
            {segment.label}
          </a>
        )
      })}
    </span>
  )
}

export function isBookingUrl(href: string) {
  return href.includes("booking.mangomint.com") || href === BOOKING_URL
}