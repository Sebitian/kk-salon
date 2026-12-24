"use client"

import dynamic from "next/dynamic"

const AiTerminalChat = dynamic(() => import("@/components/chat/ai-terminal-chat"), {
  ssr: false,
})

export default function AiTerminalChatLazy() {
  return <AiTerminalChat />
}