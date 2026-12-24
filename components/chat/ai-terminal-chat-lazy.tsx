"use client"

import dynamic from "next/dynamic"
import { usePathname } from "next/navigation"
import { isAdminAppPath } from "@/components/layout/public-site-shell"

const AiTerminalChat = dynamic(() => import("@/components/chat/ai-terminal-chat"), {
  ssr: false,
})

export default function AiTerminalChatLazy() {
  const pathname = usePathname()
  if (isAdminAppPath(pathname)) return null
  return <AiTerminalChat />
}