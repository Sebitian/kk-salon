import { isValidClientSessionId, markChatBookNowClicked } from "@/lib/supabase/chat-log"

type ChatEventBody = {
  clientSessionId?: string
  event?: string
}

export async function POST(request: Request) {
  let body: ChatEventBody
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 })
  }

  const clientSessionId = body.clientSessionId?.trim()
  if (!clientSessionId || !isValidClientSessionId(clientSessionId)) {
    return Response.json({ error: "Invalid clientSessionId." }, { status: 400 })
  }

  if (body.event !== "book_now_clicked") {
    return Response.json({ error: "Unsupported event." }, { status: 400 })
  }

  void markChatBookNowClicked(clientSessionId)
  return Response.json({ ok: true })
}