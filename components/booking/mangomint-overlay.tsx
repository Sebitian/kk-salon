"use client"

import Script from "next/script"
import { useEffect } from "react"

function hideMangomintWebChat() {
  if (typeof window === "undefined") return
  const mm = window.Mangomint
  if (mm && typeof mm.hideWebChat === "function") {
    mm.hideWebChat()
  }
}

export default function MangomintOverlay() {
  useEffect(() => {
    window.Mangomint = window.Mangomint || {}
    window.Mangomint.CompanyId = 741141

    hideMangomintWebChat()

    const interval = window.setInterval(hideMangomintWebChat, 2000)
    const timeout = window.setTimeout(() => window.clearInterval(interval), 15000)

    return () => {
      window.clearInterval(interval)
      window.clearTimeout(timeout)
    }
  }, [])

  return (
    <>
      <Script id="mangomint-overlay-init" strategy="afterInteractive">
        {`
          window.Mangomint = window.Mangomint || {};
          window.Mangomint.CompanyId = 741141;
        `}
      </Script>
      <Script
        src="https://booking.mangomint.com/app.js"
        strategy="afterInteractive"
        async
        onLoad={hideMangomintWebChat}
      />
    </>
  )
}

declare global {
  interface Window {
    Mangomint: {
      CompanyId?: number
      hideWebChat?: () => void
      showWebChat?: () => void
      [key: string]: unknown
    }
  }
}