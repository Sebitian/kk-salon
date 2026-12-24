"use client"

import type React from "react"
import { usePathname } from "next/navigation"
import Header from "@/components/layout/header"
import Footer from "@/components/layout/footer"
import AugustSpecialsWidgetLazy from "@/components/widgets/august-specials-widget-lazy"
import PromotionsPopupLazy from "@/components/widgets/promotions-popup-lazy"
import MangomintOverlay from "@/components/booking/mangomint-overlay"
import AiTerminalChatLazy from "@/components/chat/ai-terminal-chat-lazy"

export function isAdminAppPath(pathname: string | null): boolean {
  return Boolean(pathname?.startsWith("/admin"))
}

export default function PublicSiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  if (isAdminAppPath(pathname)) {
    return children
  }

  return (
    <>
      <MangomintOverlay />
      <Header />
      <main>{children}</main>
      <Footer />
      <PromotionsPopupLazy />
      <AugustSpecialsWidgetLazy />
      <AiTerminalChatLazy />
    </>
  )
}