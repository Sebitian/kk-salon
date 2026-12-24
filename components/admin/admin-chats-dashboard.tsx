"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import type { SupabaseClient, User } from "@supabase/supabase-js"
import { LogOut, Radio, RefreshCw, Search } from "lucide-react"
import { createSupabaseBrowserClient } from "@/lib/supabase/browser"
import type { ChatMessageRow, ChatSessionRow } from "@/lib/supabase/types"

const AUTO_REFRESH_MS = 5000

function isAdminUser(user: User | null): boolean {
  if (!user) return false
  const role = user.app_metadata?.role
  return role === "admin"
}

function truncatePreview(text: string, maxLen = 140): string {
  const normalized = text.replace(/\s+/g, " ").trim()
  if (!normalized) return "No visitor question logged yet"
  if (normalized.length <= maxLen) return normalized
  return `${normalized.slice(0, maxLen - 1)}…`
}

function formatWhen(iso: string | null) {
  if (!iso) return "—"
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export default function AdminChatsDashboard() {
  const [supabase, setSupabase] = useState<SupabaseClient | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [user, setUser] = useState<User | null>(null)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [authError, setAuthError] = useState<string | null>(null)
  const [sessions, setSessions] = useState<ChatSessionRow[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessageRow[]>([])
  const [search, setSearch] = useState("")
  const [tabVisible, setTabVisible] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [firstUserQuestionBySession, setFirstUserQuestionBySession] = useState<
    Record<string, string>
  >({})
  const [refreshing, setRefreshing] = useState(false)
  const messagesScrollRef = useRef<HTMLDivElement>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const prevMessageCountRef = useRef(0)
  const pollInFlightRef = useRef(false)
  const selectedIdRef = useRef<string | null>(null)
  selectedIdRef.current = selectedId

  const selectedSession = sessions.find((s) => s.id === selectedId) ?? null

  const loadFirstUserQuestions = useCallback(
    async (sessionIds: string[]) => {
      if (!supabase || sessionIds.length === 0) {
        setFirstUserQuestionBySession({})
        return
      }
      const { data, error } = await supabase
        .from("chat_messages")
        .select("session_id, content, created_at")
        .eq("role", "user")
        .in("session_id", sessionIds)
        .order("created_at", { ascending: true })
      if (error) {
        console.warn("[admin/chats] Failed to load first user questions:", error.message)
        return
      }
      const map: Record<string, string> = {}
      for (const row of data ?? []) {
        const sid = row.session_id as string
        const content = (row.content as string)?.trim()
        if (!map[sid] && content) map[sid] = content
      }
      setFirstUserQuestionBySession((prev) => ({ ...prev, ...map }))
    },
    [supabase],
  )

  const refreshSessions = useCallback(
    async (options?: { silent?: boolean }) => {
      const silent = options?.silent ?? false
      if (!supabase) return false
      const { data, error } = await supabase
        .from("chat_sessions")
        .select("*")
        .order("last_message_at", { ascending: false, nullsFirst: false })
        .limit(200)
      if (error) {
        if (silent) {
          console.warn("[admin/chats] Session poll failed:", error.message)
        } else {
          setLoadError(error.message)
        }
        return false
      }
      const rows = (data ?? []) as ChatSessionRow[]
      setSessions(rows)
      if (!silent) setLoadError(null)
      await loadFirstUserQuestions(rows.map((s) => s.id))
      return true
    },
    [supabase, loadFirstUserQuestions],
  )

  const loadMessages = useCallback(
    async (sessionId: string, options?: { silent?: boolean }) => {
      const silent = options?.silent ?? false
      if (!supabase) return
      const { data, error } = await supabase
        .from("chat_messages")
        .select("*")
        .eq("session_id", sessionId)
        .order("created_at", { ascending: true })
      if (error) {
        if (silent) {
          console.warn("[admin/chats] Message poll failed:", error.message)
        } else {
          setLoadError(error.message)
        }
        return
      }
      const incoming = (data ?? []) as ChatMessageRow[]
      setMessages((prev) => {
        if (
          prev.length === incoming.length &&
          prev.every((m, i) => m.id === incoming[i]?.id)
        ) {
          return prev
        }
        return incoming
      })
    },
    [supabase],
  )

  const runAutoRefresh = useCallback(async () => {
    if (pollInFlightRef.current) return
    if (typeof document !== "undefined" && document.visibilityState !== "visible") return
    if (!supabase || !user || !isAdminUser(user)) return

    pollInFlightRef.current = true
    try {
      await refreshSessions({ silent: true })
      const sessionId = selectedIdRef.current
      if (sessionId) {
        await loadMessages(sessionId, { silent: true })
      }
    } finally {
      pollInFlightRef.current = false
    }
  }, [supabase, user, refreshSessions, loadMessages])

  useEffect(() => {
    try {
      setSupabase(createSupabaseBrowserClient())
    } catch {
      setSupabase(null)
      setAuthReady(true)
    }
  }, [])

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null)
      setAuthReady(true)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })
    return () => sub.subscription.unsubscribe()
  }, [supabase])

  useEffect(() => {
    if (!user || !isAdminUser(user)) return
    void refreshSessions()
  }, [user, refreshSessions])

  useEffect(() => {
    if (!selectedId) {
      setMessages([])
      return
    }
    void loadMessages(selectedId)
  }, [selectedId, loadMessages])

  useEffect(() => {
    if (!user || !isAdminUser(user)) return

    const onVisibilityChange = () => {
      const visible = document.visibilityState === "visible"
      setTabVisible(visible)
      if (visible) void runAutoRefresh()
    }

    setTabVisible(document.visibilityState === "visible")
    document.addEventListener("visibilitychange", onVisibilityChange)
    const interval = window.setInterval(() => {
      void runAutoRefresh()
    }, AUTO_REFRESH_MS)

    return () => {
      window.clearInterval(interval)
      document.removeEventListener("visibilitychange", onVisibilityChange)
    }
  }, [user, runAutoRefresh])

  useEffect(() => {
    if (!selectedId) return
    prevMessageCountRef.current = 0
    messagesScrollRef.current?.scrollTo({ top: 0, behavior: "auto" })
  }, [selectedId])

  useEffect(() => {
    const count = messages.length
    const prev = prevMessageCountRef.current
    prevMessageCountRef.current = count
    if (count > prev && prev > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
    }
  }, [messages])

  const filteredSessions = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return sessions
    return sessions.filter((s) => {
      const question = firstUserQuestionBySession[s.id]?.toLowerCase() ?? ""
      return (
        question.includes(q) ||
        s.page_path?.toLowerCase().includes(q) ||
        s.visitor_id?.toLowerCase().includes(q) ||
        s.client_session_id.toLowerCase().includes(q)
      )
    })
  }, [sessions, search, firstUserQuestionBySession])

  const handleRefresh = async () => {
    if (pollInFlightRef.current) return
    pollInFlightRef.current = true
    setRefreshing(true)
    try {
      await refreshSessions()
      if (selectedId) await loadMessages(selectedId)
    } finally {
      pollInFlightRef.current = false
      setRefreshing(false)
    }
  }

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthError(null)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) setAuthError(error.message)
  }

  const handleSignOut = async () => {
    pollInFlightRef.current = false
    await supabase.auth.signOut()
    setSelectedId(null)
    setSessions([])
    setMessages([])
    setFirstUserQuestionBySession({})
  }

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf8f5] text-sm text-salon-brown/50">
        Loading…
      </div>
    )
  }

  if (!supabase) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf8f5] px-4 text-center font-sans">
        <p className="text-sm text-salon-brown/70">
          Supabase is not configured for this environment. Add{" "}
          <code className="text-xs">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
          <code className="text-xs">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>.
        </p>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf8f5] px-4 font-sans">
        <form
          onSubmit={handleSignIn}
          className="w-full max-w-md rounded-2xl border border-black/[0.06] bg-white p-8 shadow-sm"
        >
          <h1 className="text-xl font-semibold text-salon-brown">Kossof chat inbox</h1>
          <p className="mt-2 text-sm text-salon-brown/60">Sign in with your admin account.</p>
          <label className="mt-6 block text-sm font-medium text-salon-brown">
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-black/10 px-3 py-2.5 text-base"
              required
            />
          </label>
          <label className="mt-4 block text-sm font-medium text-salon-brown">
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-black/10 px-3 py-2.5 text-base"
              required
            />
          </label>
          {authError && <p className="mt-3 text-sm text-red-600">{authError}</p>}
          <button
            type="submit"
            className="mt-6 w-full rounded-full bg-salon-raspberry py-2.5 text-sm font-semibold text-white hover:bg-primary/90"
          >
            Sign in
          </button>
        </form>
      </div>
    )
  }

  if (!isAdminUser(user)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#faf8f5] px-4 font-sans text-center">
        <p className="text-lg font-semibold text-salon-brown">Admin access required</p>
        <p className="max-w-md text-sm text-salon-brown/60">
          This inbox is limited to accounts with admin privileges. If you believe this is an error,
          contact the site owner.
        </p>
        <button
          type="button"
          onClick={handleSignOut}
          className="rounded-full border border-black/10 px-5 py-2 text-sm font-medium text-salon-brown"
        >
          Sign out
        </button>
      </div>
    )
  }

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-[#faf8f5] font-sans text-salon-brown">
      <header className="z-10 flex shrink-0 items-center justify-between gap-3 border-b border-black/[0.08] bg-white px-4 py-3 shadow-sm md:px-6">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-salon-brown">
            Kossof Chat Inbox
          </h1>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-salon-brown/55">
            <Radio
              className={`h-3.5 w-3.5 ${
                tabVisible ? "text-emerald-600" : "text-salon-brown/35"
              }`}
            />
            {tabVisible
              ? `Auto-refresh · ${AUTO_REFRESH_MS / 1000}s`
              : "Auto-refresh paused (tab hidden)"}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
            className="flex items-center gap-1.5 rounded-full border border-black/10 px-3 py-1.5 text-xs font-medium text-salon-brown/80 hover:bg-salon-taupe/25 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex items-center gap-1.5 rounded-full border border-black/10 px-3 py-1.5 text-xs font-medium text-salon-brown/80 hover:bg-salon-taupe/25"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <aside
          className={`flex min-h-0 w-full flex-col border-r border-black/[0.06] bg-white md:w-[min(100%,24rem)] md:shrink-0 ${
            selectedId ? "hidden md:flex" : "flex"
          }`}
        >
          <div className="border-b border-black/[0.06] px-3 py-2.5">
            <p className="px-1 text-xs font-semibold uppercase tracking-wide text-salon-brown/45">
              Conversations
            </p>
            <div className="mt-2 flex items-center gap-2 rounded-full border border-black/[0.08] bg-[#faf8f5] px-3 py-2">
              <Search className="h-4 w-4 shrink-0 text-salon-brown/40" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search questions, path, visitor…"
                className="w-full bg-transparent text-sm outline-none placeholder:text-salon-brown/40"
              />
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {loadError && <p className="p-3 text-xs text-red-600">{loadError}</p>}
            {filteredSessions.length === 0 ? (
              <p className="p-4 text-sm text-salon-brown/50">No conversations yet.</p>
            ) : (
              <ul>
                {filteredSessions.map((session) => {
                  const headline = truncatePreview(firstUserQuestionBySession[session.id] ?? "")
                  return (
                    <li key={session.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(session.id)}
                        className={`w-full border-b border-black/[0.04] px-4 py-3.5 text-left transition-colors hover:bg-[#fff5f9] ${
                          selectedId === session.id ? "bg-[#fdeef6]/80" : ""
                        }`}
                      >
                        <p className="line-clamp-2 text-sm font-semibold leading-snug text-salon-brown">
                          {headline}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-salon-brown/50">
                          <span className="truncate">{session.page_path || "/"}</span>
                          <span aria-hidden>·</span>
                          <span className="shrink-0">
                            {formatWhen(session.last_message_at ?? session.started_at)}
                          </span>
                          <span aria-hidden>·</span>
                          <span>{session.message_count} msgs</span>
                          {session.clicked_book_now && (
                            <span className="rounded-full bg-salon-raspberry/10 px-2 py-0.5 font-medium text-salon-raspberry">
                              Book Now
                            </span>
                          )}
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </aside>

        <section
          className={`min-h-0 flex-1 flex-col bg-white ${
            selectedId ? "flex" : "hidden md:flex"
          }`}
        >
          {!selectedSession ? (
            <div className="flex flex-1 items-center justify-center p-8 text-sm text-salon-brown/50">
              Select a conversation to read visitor questions and replies.
            </div>
          ) : (
            <>
              <div className="shrink-0 border-b border-black/[0.06] px-4 py-3 md:px-6">
                <button
                  type="button"
                  className="mb-2 text-xs font-medium text-salon-raspberry md:hidden"
                  onClick={() => setSelectedId(null)}
                >
                  ← Back to inbox
                </button>
                <p className="line-clamp-2 text-sm font-semibold text-salon-brown">
                  {truncatePreview(
                    firstUserQuestionBySession[selectedSession.id] ?? "",
                    200,
                  )}
                </p>
                <p className="mt-1 text-xs text-salon-brown/55">
                  {selectedSession.page_path || "/"} · Started{" "}
                  {formatWhen(selectedSession.started_at)}
                  {selectedSession.visitor_id
                    ? ` · Visitor ${selectedSession.visitor_id.slice(0, 12)}…`
                    : ""}
                </p>
              </div>
              <div
                ref={messagesScrollRef}
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 md:px-6"
              >
                <div className="mx-auto flex max-w-2xl flex-col gap-5 pb-4">
                  {messages.map((message) => {
                    const isUser = message.role === "user"
                    const body = message.content?.trim() || "(empty message)"
                    return (
                      <div
                        key={message.id}
                        className={`flex flex-col gap-1.5 ${isUser ? "items-end" : "items-start"}`}
                      >
                        <div
                          className={`flex w-full max-w-[92%] items-baseline gap-2 ${
                            isUser ? "justify-end" : "justify-start"
                          }`}
                        >
                          <span className="text-[11px] font-bold uppercase tracking-wide text-salon-brown/65">
                            {isUser ? "Visitor" : "Concierge"}
                          </span>
                          <span className="text-[10px] text-salon-brown/45">
                            {formatWhen(message.created_at)}
                          </span>
                        </div>
                        <div
                          className={
                            isUser
                              ? "w-full max-w-[92%] rounded-2xl rounded-br-md border-2 border-[#f3b8d4] bg-[#fdeef6] px-4 py-3 text-sm font-medium leading-relaxed text-salon-brown shadow-sm"
                              : "w-full max-w-[92%] rounded-2xl rounded-bl-md border border-black/[0.06] bg-[#faf8f5] px-4 py-3 text-sm leading-relaxed text-salon-brown/90"
                          }
                        >
                          {isUser ? (
                            <p className="whitespace-pre-wrap break-words">{body}</p>
                          ) : (
                            <div className="prose prose-sm max-w-none text-salon-brown prose-p:my-1 prose-a:text-salon-raspberry">
                              <ReactMarkdown remarkPlugins={[remarkGfm]}>{body}</ReactMarkdown>
                            </div>
                          )}
                          {!isUser && (message.model || message.latency_ms != null) && (
                            <p className="mt-2 border-t border-black/[0.06] pt-2 text-[10px] uppercase tracking-wide text-salon-brown/45">
                              {message.model}
                              {message.latency_ms != null ? ` · ${message.latency_ms}ms` : ""}
                            </p>
                          )}
                        </div>
                      </div>
                    )
                  })}
                  <div ref={messagesEndRef} />
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  )
}