"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import type { SupabaseClient, User } from "@supabase/supabase-js"
import { LogOut, Radio, RefreshCw, Search } from "lucide-react"
import { createSupabaseBrowserClient } from "@/lib/supabase/browser"
import type { ChatMessageRow, ChatSessionRow, VisitorRow } from "@/lib/supabase/types"
import {
  buildVisitorGroups,
  isKnownVisitor,
  matchesPersonFilter,
  type PersonFilter,
  visitorDisplayTitle,
} from "@/components/admin/visitor-helpers"
import { visitorLabelFromId } from "@/lib/supabase/visitor-label"

const AUTO_REFRESH_MS = 5000

type SessionViewId = "all" | string

type EditDraft = {
  name: string
  email: string
  phone: string
  notes: string
}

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

function draftFromVisitor(visitor: VisitorRow): EditDraft {
  return {
    name: visitor.name ?? "",
    email: visitor.email ?? "",
    phone: visitor.phone ?? "",
    notes: visitor.notes ?? "",
  }
}

function KnownBadge({ known }: { known: boolean }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
        known
          ? "bg-emerald-50 text-emerald-800"
          : "bg-salon-taupe/40 text-salon-brown/55"
      }`}
    >
      {known ? "Known" : "Anonymous"}
    </span>
  )
}

function MessageBubble({ message }: { message: ChatMessageRow }) {
  const isUser = message.role === "user"
  const body = message.content?.trim() || "(empty message)"

  return (
    <div className={`flex flex-col gap-1.5 ${isUser ? "items-end" : "items-start"}`}>
      <div
        className={`flex w-full max-w-[92%] items-baseline gap-2 ${
          isUser ? "justify-end" : "justify-start"
        }`}
      >
        <span className="text-[11px] font-bold uppercase tracking-wide text-salon-brown/65">
          {isUser ? "Visitor" : "Concierge"}
        </span>
        <span className="text-[10px] text-salon-brown/45">{formatWhen(message.created_at)}</span>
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
}

export default function AdminChatsDashboard() {
  const [supabase, setSupabase] = useState<SupabaseClient | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [user, setUser] = useState<User | null>(null)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [authError, setAuthError] = useState<string | null>(null)
  const [sessions, setSessions] = useState<ChatSessionRow[]>([])
  const [visitorsById, setVisitorsById] = useState<Record<string, VisitorRow>>({})
  const [selectedVisitorId, setSelectedVisitorId] = useState<string | null>(null)
  const [sessionViewId, setSessionViewId] = useState<SessionViewId>("all")
  const [messages, setMessages] = useState<ChatMessageRow[]>([])
  const [search, setSearch] = useState("")
  const [personFilter, setPersonFilter] = useState<PersonFilter>("all")
  const [tabVisible, setTabVisible] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [firstUserQuestionBySession, setFirstUserQuestionBySession] = useState<
    Record<string, string>
  >({})
  const [latestUserQuestionBySession, setLatestUserQuestionBySession] = useState<
    Record<string, string>
  >({})
  const [refreshing, setRefreshing] = useState(false)
  const [isEditingVisitor, setIsEditingVisitor] = useState(false)
  const [editDraft, setEditDraft] = useState<EditDraft | null>(null)
  const [savingVisitor, setSavingVisitor] = useState(false)
  const [saveVisitorError, setSaveVisitorError] = useState<string | null>(null)

  const messagesScrollRef = useRef<HTMLDivElement>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const prevMessageCountRef = useRef(0)
  const pollInFlightRef = useRef(false)
  const selectedVisitorIdRef = useRef<string | null>(null)
  const sessionViewIdRef = useRef<SessionViewId>("all")
  const isEditingVisitorRef = useRef(false)
  const editingVisitorIdRef = useRef<string | null>(null)

  selectedVisitorIdRef.current = selectedVisitorId
  sessionViewIdRef.current = sessionViewId
  isEditingVisitorRef.current = isEditingVisitor
  editingVisitorIdRef.current = isEditingVisitor ? selectedVisitorId : null

  const visitorGroups = useMemo(
    () =>
      buildVisitorGroups({
        sessions,
        visitorsById,
        latestBySession: latestUserQuestionBySession,
        firstBySession: firstUserQuestionBySession,
      }),
    [sessions, visitorsById, latestUserQuestionBySession, firstUserQuestionBySession],
  )

  const selectedGroup =
    visitorGroups.find((g) => g.visitorId === selectedVisitorId) ?? null

  const selectedVisitor = selectedGroup?.visitor ?? null

  const loadUserQuestionMaps = useCallback(
    async (sessionIds: string[]) => {
      if (!supabase || sessionIds.length === 0) return
      const { data, error } = await supabase
        .from("chat_messages")
        .select("session_id, content, created_at")
        .eq("role", "user")
        .in("session_id", sessionIds)
        .order("created_at", { ascending: true })
      if (error) {
        console.warn("[admin/chats] Failed to load user questions:", error.message)
        return
      }
      const firstMap: Record<string, string> = {}
      const latestMap: Record<string, string> = {}
      for (const row of data ?? []) {
        const sid = row.session_id as string
        const content = (row.content as string)?.trim()
        if (!content) continue
        if (!firstMap[sid]) firstMap[sid] = content
        latestMap[sid] = content
      }
      setFirstUserQuestionBySession((prev) => ({ ...prev, ...firstMap }))
      setLatestUserQuestionBySession((prev) => ({ ...prev, ...latestMap }))
    },
    [supabase],
  )

  const loadVisitorsForSessions = useCallback(
    async (sessionRows: ChatSessionRow[], silent: boolean) => {
      if (!supabase) return
      const ids = [
        ...new Set(
          sessionRows.map((s) => s.visitor_id?.trim()).filter((id): id is string => Boolean(id)),
        ),
      ]
      if (ids.length === 0) return

      const { data, error } = await supabase.from("visitors").select("*").in("id", ids)
      if (error) {
        if (silent) {
          console.warn("[admin/chats] Visitor poll failed:", error.message)
        } else {
          setLoadError(error.message)
        }
        return
      }

      setVisitorsById((prev) => {
        const next = { ...prev }
        for (const row of data ?? []) {
          const visitor = row as VisitorRow
          if (
            isEditingVisitorRef.current &&
            visitor.id === editingVisitorIdRef.current
          ) {
            continue
          }
          next[visitor.id] = visitor
        }
        return next
      })
    },
    [supabase],
  )

  const refreshSessions = useCallback(
    async (options?: { silent?: boolean }): Promise<ChatSessionRow[] | false> => {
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
      await Promise.all([
        loadUserQuestionMaps(rows.map((s) => s.id)),
        loadVisitorsForSessions(rows, silent),
      ])
      return rows
    },
    [supabase, loadUserQuestionMaps, loadVisitorsForSessions],
  )

  const loadMessagesForView = useCallback(
    async (
      visitorId: string,
      viewId: SessionViewId,
      options?: { silent?: boolean; sessionsSnapshot?: ChatSessionRow[] },
    ) => {
      const silent = options?.silent ?? false
      if (!supabase) return

      const sessionSource = options?.sessionsSnapshot ?? sessions
      const visitorSessions = sessionSource.filter(
        (s) => (s.visitor_id?.trim() || "unknown") === visitorId,
      )
      const sessionIds =
        viewId === "all"
          ? visitorSessions.map((s) => s.id)
          : visitorSessions.some((s) => s.id === viewId)
            ? [viewId]
            : []

      if (sessionIds.length === 0) {
        setMessages([])
        return
      }

      const { data, error } = await supabase
        .from("chat_messages")
        .select("*")
        .in("session_id", sessionIds)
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
    [supabase, sessions],
  )

  const runAutoRefresh = useCallback(async () => {
    if (pollInFlightRef.current) return
    if (typeof document !== "undefined" && document.visibilityState !== "visible") return
    if (!supabase || !user || !isAdminUser(user)) return

    pollInFlightRef.current = true
    try {
      const rows = await refreshSessions({ silent: true })
      const visitorId = selectedVisitorIdRef.current
      if (visitorId && rows) {
        await loadMessagesForView(visitorId, sessionViewIdRef.current, {
          silent: true,
          sessionsSnapshot: rows,
        })
      }
    } finally {
      pollInFlightRef.current = false
    }
  }, [supabase, user, refreshSessions, loadMessagesForView])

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
    if (!selectedVisitorId) {
      setMessages([])
      return
    }
    void loadMessagesForView(selectedVisitorId, sessionViewId)
  }, [selectedVisitorId, sessionViewId, loadMessagesForView])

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
    if (!selectedVisitorId) return
    prevMessageCountRef.current = 0
    messagesScrollRef.current?.scrollTo({ top: 0, behavior: "auto" })
  }, [selectedVisitorId, sessionViewId])

  useEffect(() => {
    const count = messages.length
    const prev = prevMessageCountRef.current
    prevMessageCountRef.current = count
    if (count > prev && prev > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
    }
  }, [messages])

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase()
    return visitorGroups.filter((group) => {
      if (!matchesPersonFilter(group.visitor, personFilter)) return false
      if (!q) return true
      const v = group.visitor
      const haystack = [
        visitorDisplayTitle(v),
        v.label,
        v.name,
        v.email,
        v.phone,
        group.latestQuestion,
        ...group.sessions.map((s) => s.page_path ?? ""),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
      return haystack.includes(q)
    })
  }, [visitorGroups, search, personFilter])

  const timelineSessions = useMemo(() => {
    if (!selectedGroup) return []
    const list = [...selectedGroup.sessions]
    if (sessionViewId !== "all") {
      return list.filter((s) => s.id === sessionViewId)
    }
    return list.sort((a, b) => a.started_at.localeCompare(b.started_at))
  }, [selectedGroup, sessionViewId])

  const messagesBySession = useMemo(() => {
    const map = new Map<string, ChatMessageRow[]>()
    for (const message of messages) {
      const list = map.get(message.session_id) ?? []
      list.push(message)
      map.set(message.session_id, list)
    }
    return map
  }, [messages])

  const handleRefresh = async () => {
    if (pollInFlightRef.current) return
    pollInFlightRef.current = true
    setRefreshing(true)
    try {
      const rows = await refreshSessions()
      if (selectedVisitorId && rows) {
        await loadMessagesForView(selectedVisitorId, sessionViewId, { sessionsSnapshot: rows })
      }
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
    setIsEditingVisitor(false)
    setEditDraft(null)
    await supabase.auth.signOut()
    setSelectedVisitorId(null)
    setSessions([])
    setMessages([])
    setVisitorsById({})
    setFirstUserQuestionBySession({})
    setLatestUserQuestionBySession({})
  }

  const openEditVisitor = () => {
    if (!selectedVisitor) return
    setEditDraft(draftFromVisitor(selectedVisitor))
    setSaveVisitorError(null)
    setIsEditingVisitor(true)
  }

  const cancelEditVisitor = () => {
    setIsEditingVisitor(false)
    setEditDraft(null)
    setSaveVisitorError(null)
  }

  const saveVisitorProfile = async () => {
    if (!supabase || !selectedVisitorId || !editDraft) return
    setSavingVisitor(true)
    setSaveVisitorError(null)
    const patch = {
      name: editDraft.name.trim() || null,
      email: editDraft.email.trim() || null,
      phone: editDraft.phone.trim() || null,
      notes: editDraft.notes.trim() || null,
    }
    const now = new Date().toISOString()
    const existing = selectedGroup?.visitor
    const { data, error } = await supabase
      .from("visitors")
      .upsert(
        {
          id: selectedVisitorId,
          label: existing?.label || visitorLabelFromId(selectedVisitorId),
          first_seen_at: existing?.first_seen_at || now,
          last_seen_at: now,
          ...patch,
        },
        { onConflict: "id" },
      )
      .select("*")
      .single()
    setSavingVisitor(false)
    if (error) {
      setSaveVisitorError(error.message)
      return
    }
    if (data) {
      const row = data as VisitorRow
      setVisitorsById((prev) => ({ ...prev, [row.id]: row }))
    }
    setIsEditingVisitor(false)
    setEditDraft(null)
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

  const profileVisitor = selectedVisitor
    ? isEditingVisitor && editDraft
      ? { ...selectedVisitor, ...editDraft }
      : selectedVisitor
    : null

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-[#faf8f5] font-sans text-salon-brown">
      <header className="z-10 flex shrink-0 items-center justify-between gap-3 border-b border-black/[0.08] bg-white px-4 py-3 shadow-sm md:px-6">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-salon-brown">
            Kossof Chat Inbox
          </h1>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-salon-brown/55">
            <Radio
              className={`h-3.5 w-3.5 ${tabVisible ? "text-emerald-600" : "text-salon-brown/35"}`}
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
          className={`flex min-h-0 w-full flex-col border-r border-black/[0.06] bg-white md:w-[min(100%,26rem)] md:shrink-0 ${
            selectedVisitorId ? "hidden md:flex" : "flex"
          }`}
        >
          <div className="border-b border-black/[0.06] px-3 py-2.5">
            <p className="px-1 text-xs font-semibold uppercase tracking-wide text-salon-brown/45">
              People
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(["all", "known", "anonymous"] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPersonFilter(key)}
                  className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
                    personFilter === key
                      ? "bg-salon-raspberry text-white"
                      : "bg-[#faf8f5] text-salon-brown/70 hover:bg-salon-taupe/30"
                  }`}
                >
                  {key}
                </button>
              ))}
            </div>
            <div className="mt-2 flex items-center gap-2 rounded-full border border-black/[0.08] bg-[#faf8f5] px-3 py-2">
              <Search className="h-4 w-4 shrink-0 text-salon-brown/40" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, email, questions…"
                className="w-full bg-transparent text-sm outline-none placeholder:text-salon-brown/40"
              />
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {loadError && <p className="p-3 text-xs text-red-600">{loadError}</p>}
            {filteredGroups.length === 0 ? (
              <p className="p-4 text-sm text-salon-brown/50">No visitors match this filter.</p>
            ) : (
              <ul>
                {filteredGroups.map((group) => {
                  const known = isKnownVisitor(group.visitor)
                  const title = visitorDisplayTitle(group.visitor)
                  const headline = truncatePreview(group.latestQuestion)
                  return (
                    <li key={group.visitorId}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedVisitorId(group.visitorId)
                          setSessionViewId("all")
                          setIsEditingVisitor(false)
                          setEditDraft(null)
                        }}
                        className={`w-full border-b border-black/[0.04] px-4 py-3.5 text-left transition-colors hover:bg-[#fff5f9] ${
                          selectedVisitorId === group.visitorId ? "bg-[#fdeef6]/80" : ""
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-sm font-semibold text-salon-brown">{title}</p>
                          <KnownBadge known={known} />
                        </div>
                        <p className="mt-1.5 line-clamp-2 text-sm font-medium leading-snug text-salon-brown/90">
                          {headline}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-salon-brown/50">
                          <span>
                            {group.sessions.length} chat{group.sessions.length === 1 ? "" : "s"}
                          </span>
                          <span aria-hidden>·</span>
                          <span className="shrink-0">{formatWhen(group.latestActivityAt)}</span>
                          {group.bookedAny && (
                            <>
                              <span aria-hidden>·</span>
                              <span className="rounded-full bg-salon-raspberry/10 px-2 py-0.5 font-medium text-salon-raspberry">
                                Booked
                              </span>
                            </>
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
            selectedVisitorId ? "flex" : "hidden md:flex"
          }`}
        >
          {!selectedGroup || !profileVisitor ? (
            <div className="flex flex-1 items-center justify-center p-8 text-sm text-salon-brown/50">
              Select a visitor to see every question they asked across chats.
            </div>
          ) : (
            <>
              <div className="shrink-0 border-b border-black/[0.06] bg-[#fffafb] px-4 py-3 md:px-6">
                <button
                  type="button"
                  className="mb-2 text-xs font-medium text-salon-raspberry md:hidden"
                  onClick={() => setSelectedVisitorId(null)}
                >
                  ← Back to people
                </button>

                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-salon-brown">
                        {isEditingVisitor
                          ? "Identify visitor"
                          : visitorDisplayTitle(profileVisitor)}
                      </h2>
                      <KnownBadge known={isKnownVisitor(profileVisitor)} />
                      <span className="text-xs text-salon-brown/50">
                        {selectedGroup.sessions.length} chat
                        {selectedGroup.sessions.length === 1 ? "" : "s"}
                      </span>
                    </div>
                    {!isEditingVisitor && (
                      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-salon-brown/60">
                        {profileVisitor.email && <span>{profileVisitor.email}</span>}
                        {profileVisitor.phone && <span>{profileVisitor.phone}</span>}
                        {profileVisitor.label && (
                          <span className="text-salon-brown/45">{profileVisitor.label}</span>
                        )}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={isEditingVisitor ? cancelEditVisitor : openEditVisitor}
                    className="shrink-0 rounded-full border border-black/10 px-3 py-1.5 text-xs font-medium text-salon-brown/80 hover:bg-white"
                  >
                    {isEditingVisitor ? "Cancel" : "Identify / Edit"}
                  </button>
                </div>

                {isEditingVisitor && editDraft && (
                  <div className="mt-3 grid gap-2 rounded-xl border border-[#f3b8d4]/60 bg-white p-3 md:grid-cols-2">
                    <label className="text-xs font-medium text-salon-brown">
                      Name
                      <input
                        value={editDraft.name}
                        onChange={(e) =>
                          setEditDraft((d) => (d ? { ...d, name: e.target.value } : d))
                        }
                        className="mt-1 w-full rounded-lg border border-black/10 px-2.5 py-2 text-sm"
                      />
                    </label>
                    <label className="text-xs font-medium text-salon-brown">
                      Email
                      <input
                        type="email"
                        value={editDraft.email}
                        onChange={(e) =>
                          setEditDraft((d) => (d ? { ...d, email: e.target.value } : d))
                        }
                        className="mt-1 w-full rounded-lg border border-black/10 px-2.5 py-2 text-sm"
                      />
                    </label>
                    <label className="text-xs font-medium text-salon-brown">
                      Phone
                      <input
                        value={editDraft.phone}
                        onChange={(e) =>
                          setEditDraft((d) => (d ? { ...d, phone: e.target.value } : d))
                        }
                        className="mt-1 w-full rounded-lg border border-black/10 px-2.5 py-2 text-sm"
                      />
                    </label>
                    <label className="text-xs font-medium text-salon-brown md:col-span-2">
                      Notes
                      <textarea
                        value={editDraft.notes}
                        onChange={(e) =>
                          setEditDraft((d) => (d ? { ...d, notes: e.target.value } : d))
                        }
                        rows={2}
                        className="mt-1 w-full resize-y rounded-lg border border-black/10 px-2.5 py-2 text-sm"
                      />
                    </label>
                    <div className="flex items-center gap-2 md:col-span-2">
                      <button
                        type="button"
                        disabled={savingVisitor}
                        onClick={() => void saveVisitorProfile()}
                        className="rounded-full bg-salon-raspberry px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                      >
                        {savingVisitor ? "Saving…" : "Save visitor"}
                      </button>
                      {saveVisitorError && (
                        <p className="text-xs text-red-600">{saveVisitorError}</p>
                      )}
                    </div>
                  </div>
                )}

                {selectedGroup.sessions.length > 1 && (
                  <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                    <button
                      type="button"
                      onClick={() => setSessionViewId("all")}
                      className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
                        sessionViewId === "all"
                          ? "bg-salon-raspberry text-white"
                          : "bg-[#faf8f5] text-salon-brown/70"
                      }`}
                    >
                      All chats
                    </button>
                    {selectedGroup.sessions.map((session) => (
                      <button
                        key={session.id}
                        type="button"
                        onClick={() => setSessionViewId(session.id)}
                        className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
                          sessionViewId === session.id
                            ? "bg-salon-raspberry text-white"
                            : "bg-[#faf8f5] text-salon-brown/70"
                        }`}
                      >
                        {formatWhen(session.started_at)} · {session.page_path || "/"}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div
                ref={messagesScrollRef}
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 md:px-6"
              >
                <div className="mx-auto flex max-w-2xl flex-col gap-5 pb-4">
                  {timelineSessions.map((session) => {
                    const sessionMessages = messagesBySession.get(session.id) ?? []
                    if (sessionMessages.length === 0) return null
                    const showDivider = sessionViewId === "all" && selectedGroup.sessions.length > 1
                    return (
                      <div key={session.id} className="flex flex-col gap-4">
                        {showDivider && (
                          <div className="sticky top-0 z-[1] -mx-1 rounded-lg border border-black/[0.06] bg-white/95 px-3 py-2 text-xs text-salon-brown/65 shadow-sm backdrop-blur-sm">
                            <span className="font-semibold text-salon-brown">
                              {formatWhen(session.started_at)}
                            </span>
                            <span> · {session.page_path || "/"}</span>
                            <span> · {session.message_count} msgs</span>
                            {session.clicked_book_now && (
                              <span className="ml-2 rounded-full bg-salon-raspberry/10 px-2 py-0.5 font-medium text-salon-raspberry">
                                Booked
                              </span>
                            )}
                          </div>
                        )}
                        {sessionMessages.map((message) => (
                          <MessageBubble key={message.id} message={message} />
                        ))}
                      </div>
                    )
                  })}
                  {messages.length === 0 && (
                    <p className="text-sm text-salon-brown/50">No messages in this view yet.</p>
                  )}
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