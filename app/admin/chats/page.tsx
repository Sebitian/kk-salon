import type { Metadata } from "next"
import AdminChatsDashboard from "@/components/admin/admin-chats-dashboard"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Chat inbox | Admin",
  robots: { index: false, follow: false },
}

export default function AdminChatsPage() {
  return <AdminChatsDashboard />
}