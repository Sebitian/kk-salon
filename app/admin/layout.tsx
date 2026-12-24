import type React from "react"

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-[100dvh] bg-[#faf8f5]">{children}</div>
}