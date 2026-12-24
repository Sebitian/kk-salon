"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import { LogOut, Radio, RefreshCw, Search } from "lucide-react"
import type { ChatMessageRow, ChatSessionRow, VisitorRow } from "@/lib/supabase/types"
import {
  AdminUnauthorizedError,
  fetchAdminChatsBundle,
  fetchAdminMe,
  loginAdmin,
  logoutAdmin,
  upsertAdminVisitor,
} from "@/components/admin/admin-api"
import { mergeVisitorGroupsByContact } from "@/lib/admin/visitor-group-merge"
import {
  buildVisitorGroups,
  isKnownVisitor,
  matchesPersonFilter,
  type PersonFilter,
  type VisitorGroup,
  visitorDisplayTitle,
} from "@/components/admin/visitor-helpers"
import VisitorProfileDrawer from "@/components/admin/visitor-profile-drawer"
import VisitorProfilePanel from "@/components/admin/visitor-profile-panel"
import {
  parseVisitorProfileMetadata,
  visitorNeedsCallback,
} from "@/lib/chatbot/visitor-profile-types"
import { visitorLabelFromId } from "@/lib/supabase/visitor-label"

const AUTO_REFRESH_MS = 5000

type SessionViewId = "all" | string
type MessageSortOrder = "newest" | "oldest"

type EditDraft = {
  name: string
  email: string
  phone: string
  notes: string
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

function formatCloudWatchTimestamp(iso: string | null) {
  if (!iso) return "—"
  try {
    const date = new Date(iso)
    const parts = new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).formatToParts(date)
    const pick = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((p) => p.type === type)?.value ?? ""
    return `${pick("year")}-${pick("month")}-${pick("day")} ${pick("hour")}:${pick("minute")}:${pick("second")}`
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

function computeMessageSessionIds(
  groupSessions: ChatSessionRow[],
  viewId: SessionViewId,
): string[] {
  if (viewId === "all") return groupSessions.map((s) => s.id)
  return groupSessions.some((s) => s.id === viewId) ? [viewId] : []
}

function findVisitorGroup(
  groups: VisitorGroup[],
  selectedId: string | null,
): VisitorGroup | null {
  if (!selectedId) return null
  return (
    groups.find(
      (g) =>
        g.visitorId === selectedId || g.memberVisitorIds.includes(selectedId),
    ) ?? null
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
        <span className="font-mono text-[10px] tabular-nums text-salon-brown/50">
          {formatCloudWatchTimestamp(message.created_at)}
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
}

export default function AdminChatsDashboard() {
  const [authReady, setAuthReady] = useState(false)
  const [authenticated, setAuthenticated] = useState(false)
  const [adminEmail, setAdminEmail] = useState<string | null>(null)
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
  const [profileDrawerOpen, setProfileDrawerOpen] = useState(false)
  const [messageSortOrder, setMessageSortOrder] =
    useState<MessageSortOrder>("newest")

  useEffect(() => {
    setProfileDrawerOpen(false)
  }, [selectedVisitorId])

  const messagesScrollRef = useRef<HTMLDivElement>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const prevMessageCountRef = useRef(0)
  const pollInFlightRef = useRef(false)
  const selectedVisitorIdRef = useRef<string | null>(null)
  const sessionViewIdRef = useRef<SessionViewId>("all")
  const isEditingVisitorRef = useRef(false)
  const editingVisitorIdRef = useRef<string | null>(null)
  const sessionsRef = useRef<ChatSessionRow[]>([])

  sessionsRef.current = sessions
  selectedVisitorIdRef.current = selectedVisitorId
  sessionViewIdRef.current = sessionViewId
  isEditingVisitorRef.current = isEditingVisitor
  editingVisitorIdRef.current = isEditingVisitor ? selectedVisitorId : null

  const visitorGroups = useMemo(() => {
    const base = buildVisitorGroups({
      sessions,
      visitorsById,
      latestBySession: latestUserQuestionBySession,
      firstBySession: firstUserQuestionBySession,
    })
    return mergeVisitorGroupsByContact(
      base,
      latestUserQuestionBySession,
      firstUserQuestionBySession,
    )
  }, [sessions, visitorsById, latestUserQuestionBySession, firstUserQuestionBySession])

  const visitorGroupsRef = useRef(visitorGroups)
  visitorGroupsRef.current = visitorGroups

  const selectedGroup = findVisitorGroup(visitorGroups, selectedVisitorId)

  const selectedVisitor = selectedGroup?.visitor ?? null

  const handleUnauthorized = useCallback(() => {
    setAuthenticated(false)
    setAdminEmail(null)
    setSelectedVisitorId(null)
    setSessions([])
    setMessages([])
    setVisitorsById({})
  }, [])

  const applyChatsBundle = useCallback(
    (
      bundle: Awaited<ReturnType<typeof fetchAdminChatsBundle>>,
      options?: { silent?: boolean; mergeMessages?: boolean },
    ) => {
      setSessions(bundle.sessions)
      setFirstUserQuestionBySession((prev) => ({ ...prev, ...bundle.firstBySession }))
      setLatestUserQuestionBySession((prev) => ({ ...prev, ...bundle.latestBySession }))
      setVisitorsById((prev) => {
        const next = { ...prev }
        for (const visitor of bundle.visitors) {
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
      if (options?.mergeMessages && bundle.messages) {
        const incoming = bundle.messages
        setMessages((prev) => {
          if (
            prev.length === incoming.length &&
            prev.every((m, i) => m.id === incoming[i]?.id)
          ) {
            return prev
          }
          return incoming
        })
      }
      if (!options?.silent) setLoadError(null)
    },
    [],
  )

  const loadAdminData = useCallback(
    async (options?: {
      silent?: boolean
      messageSessionIds?: string[]
      sessionsSnapshot?: ChatSessionRow[]
    }): Promise<ChatSessionRow[] | false> => {
      const silent = options?.silent ?? false
      try {
        let messageSessionIds = options?.messageSessionIds
        const visitorId = selectedVisitorIdRef.current
        if (visitorId && (!messageSessionIds || messageSessionIds.length === 0)) {
          const group = findVisitorGroup(visitorGroupsRef.current, visitorId)
          if (group) {
            messageSessionIds = computeMessageSessionIds(
              group.sessions,
              sessionViewIdRef.current,
            )
          }
        }

        const bundle = await fetchAdminChatsBundle(
          messageSessionIds && messageSessionIds.length > 0
            ? messageSessionIds
            : undefined,
        )
        applyChatsBundle(bundle, {
          silent,
          mergeMessages: Boolean(messageSessionIds && messageSessionIds.length > 0),
        })
        return bundle.sessions
      } catch (error) {
        if (error instanceof AdminUnauthorizedError) {
          handleUnauthorized()
          return false
        }
        const message = error instanceof Error ? error.message : "Load failed"
        if (silent) console.warn("[admin/chats]", message)
        else setLoadError(message)
        return false
      }
    },
    [applyChatsBundle, handleUnauthorized],
  )

  const runAutoRefresh = useCallback(async () => {
    if (pollInFlightRef.current) return
    if (typeof document !== "undefined" && document.visibilityState !== "visible") return
    if (!authenticated) return

    pollInFlightRef.current = true
    try {
      await loadAdminData({ silent: true })
    } finally {
      pollInFlightRef.current = false
    }
  }, [authenticated, loadAdminData])

  useEffect(() => {
    void fetchAdminMe()
      .then((me) => {
        setAuthenticated(me.authenticated)
        setAdminEmail(me.email ?? null)
      })
      .catch(() => handleUnauthorized())
      .finally(() => setAuthReady(true))
  }, [handleUnauthorized])

  useEffect(() => {
    if (!authenticated) return
    void loadAdminData()
  }, [authenticated, loadAdminData])

  useEffect(() => {
    if (!authenticated || !selectedVisitorId) {
      setMessages([])
      return
    }
    const group = findVisitorGroup(visitorGroupsRef.current, selectedVisitorId)
    if (!group) return
    const ids = computeMessageSessionIds(group.sessions, sessionViewId)
    void loadAdminData({ messageSessionIds: ids })
  }, [selectedVisitorId, sessionViewId, authenticated, loadAdminData])

  useEffect(() => {
    if (!authenticated) return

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
  }, [authenticated, runAutoRefresh])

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
      if (messageSortOrder === "newest") {
        messagesScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" })
      } else {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
      }
    }
  }, [messages, messageSortOrder])

  useEffect(() => {
    messagesScrollRef.current?.scrollTo({ top: 0, behavior: "auto" })
  }, [messageSortOrder])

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
    if (messageSortOrder === "oldest") {
      return list.sort((a, b) => a.started_at.localeCompare(b.started_at))
    }
    return list
  }, [selectedGroup, sessionViewId, messageSortOrder])

  const messagesBySession = useMemo(() => {
    const map = new Map<string, ChatMessageRow[]>()
    for (const message of messages) {
      const list = map.get(message.session_id) ?? []
      list.push(message)
      map.set(message.session_id, list)
    }
    return map
  }, [messages])

  const displayMessages = useMemo(() => {
    const rows: { message: ChatMessageRow; session: ChatSessionRow }[] = []
    for (const session of timelineSessions) {
      for (const message of messagesBySession.get(session.id) ?? []) {
        rows.push({ message, session })
      }
    }
    rows.sort((a, b) => {
      const cmp = a.message.created_at.localeCompare(b.message.created_at)
      return messageSortOrder === "newest" ? -cmp : cmp
    })
    return rows
  }, [timelineSessions, messagesBySession, messageSortOrder])

  const handleRefresh = async () => {
    if (pollInFlightRef.current) return
    pollInFlightRef.current = true
    setRefreshing(true)
    try {
      const group = findVisitorGroup(visitorGroupsRef.current, selectedVisitorId)
      const ids = group
        ? computeMessageSessionIds(group.sessions, sessionViewId)
        : undefined
      await loadAdminData({ messageSessionIds: ids })
    } finally {
      pollInFlightRef.current = false
      setRefreshing(false)
    }
  }

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthError(null)
    try {
      const { email: signedInEmail } = await loginAdmin(email, password)
      setAuthenticated(true)
      setAdminEmail(signedInEmail)
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Sign in failed.")
    }
  }

  const handleSignOut = async () => {
    pollInFlightRef.current = false
    setIsEditingVisitor(false)
    setEditDraft(null)
    try {
      await logoutAdmin()
    } catch {
      // ignore
    }
    handleUnauthorized()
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
    if (!selectedVisitorId || !editDraft) return
    setSavingVisitor(true)
    setSaveVisitorError(null)
    try {
      const row = await upsertAdminVisitor({
        id: selectedVisitorId,
        label: selectedGroup?.visitor.label || visitorLabelFromId(selectedVisitorId),
        name: editDraft.name.trim() || null,
        email: editDraft.email.trim() || null,
        phone: editDraft.phone.trim() || null,
        notes: editDraft.notes.trim() || null,
      })
      setVisitorsById((prev) => ({ ...prev, [row.id]: row }))
      setIsEditingVisitor(false)
      setEditDraft(null)
    } catch (error) {
      if (error instanceof AdminUnauthorizedError) {
        handleUnauthorized()
      } else {
        setSaveVisitorError(error instanceof Error ? error.message : "Save failed")
      }
    } finally {
      setSavingVisitor(false)
    }
  }

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf8f5] text-sm text-salon-brown/50">
        Loading…
      </div>
    )
  }

  if (!authenticated) {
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
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
            className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-black/10 px-3 py-1.5 text-xs font-medium text-salon-brown/80 hover:bg-salon-taupe/25 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-black/10 px-3 py-1.5 text-xs font-medium text-salon-brown/80 hover:bg-salon-taupe/25"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </header>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col md:flex-row">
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
              {(
                [
                  ["all", "All"],
                  ["known", "Known"],
                  ["anonymous", "Anonymous"],
                  ["needs_callback", "Needs callback"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPersonFilter(key)}
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    personFilter === key
                      ? "bg-salon-raspberry text-white"
                      : "bg-[#faf8f5] text-salon-brown/70 hover:bg-salon-taupe/30"
                  }`}
                >
                  {label}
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
                  const needsCallback = visitorNeedsCallback(
                    parseVisitorProfileMetadata(
                      (group.visitor.metadata as Record<string, unknown> | null) ?? null,
                    ),
                  )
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
                          {needsCallback && (
                            <>
                              <span aria-hidden>·</span>
                              <span className="rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-900">
                                Callback
                              </span>
                            </>
                          )}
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
          className={`min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-white ${
            selectedVisitorId ? "flex" : "hidden md:flex"
          }`}
        >
          {!selectedGroup || !profileVisitor ? (
            <div className="flex flex-1 items-center justify-center p-8 text-sm text-salon-brown/50">
              Select a visitor to see every question they asked across chats.
            </div>
          ) : (
            <>
              <div className="min-w-0 max-w-full shrink-0 border-b border-black/[0.06] bg-[#fffafb] px-4 py-3 md:px-6">
                <button
                  type="button"
                  className="mb-2 text-xs font-medium text-salon-raspberry md:hidden"
                  onClick={() => setSelectedVisitorId(null)}
                >
                  ← Back to people
                </button>

                <div className="flex min-w-0 max-w-full flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 basis-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {isEditingVisitor ? (
                        <h2 className="text-base font-semibold text-salon-brown">
                          Identify visitor
                        </h2>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setProfileDrawerOpen(true)}
                          className="text-left text-base font-semibold text-salon-brown underline decoration-[#f3b8d4]/80 decoration-2 underline-offset-2 hover:text-salon-raspberry"
                        >
                          {visitorDisplayTitle(profileVisitor)}
                        </button>
                      )}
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
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {!isEditingVisitor && (
                      <button
                        type="button"
                        onClick={() => setProfileDrawerOpen(true)}
                        className="rounded-full border border-[#f3b8d4]/80 bg-white px-3 py-1.5 text-xs font-medium text-salon-raspberry hover:bg-[#fff5f9]"
                      >
                        View profile
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={isEditingVisitor ? cancelEditVisitor : openEditVisitor}
                      className="rounded-full border border-black/10 px-3 py-1.5 text-xs font-medium text-salon-brown/80 hover:bg-white"
                    >
                      {isEditingVisitor ? "Cancel" : "Identify / Edit"}
                    </button>
                  </div>
                </div>

                {!isEditingVisitor && selectedVisitor && (
                  <VisitorProfilePanel
                    visitor={selectedVisitor}
                    sessions={selectedGroup.sessions}
                    bookedAny={selectedGroup.bookedAny}
                  />
                )}

                {isEditingVisitor && editDraft && (
                  <div className="mt-3 grid min-w-0 max-w-full gap-2 rounded-xl border border-[#f3b8d4]/60 bg-white p-3 md:grid-cols-2">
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

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-salon-brown/45">
                    Order
                  </span>
                  <div
                    className="inline-flex rounded-full border border-black/[0.08] bg-white p-0.5 text-[11px] font-medium"
                    role="group"
                    aria-label="Message sort order"
                  >
                    <button
                      type="button"
                      onClick={() => setMessageSortOrder("newest")}
                      className={`rounded-full px-2.5 py-1 ${
                        messageSortOrder === "newest"
                          ? "bg-salon-raspberry text-white"
                          : "text-salon-brown/70 hover:bg-[#faf8f5]"
                      }`}
                    >
                      Newest first
                    </button>
                    <button
                      type="button"
                      onClick={() => setMessageSortOrder("oldest")}
                      className={`rounded-full px-2.5 py-1 ${
                        messageSortOrder === "oldest"
                          ? "bg-salon-raspberry text-white"
                          : "text-salon-brown/70 hover:bg-[#faf8f5]"
                      }`}
                    >
                      Oldest first
                    </button>
                  </div>
                </div>

                {selectedGroup.sessions.length > 1 && (
                  <div className="relative mt-3 min-w-0 max-w-full">
                    <div className="flex gap-2 overflow-x-auto pb-1 pr-6 [scrollbar-width:thin]">
                    <button
                      type="button"
                      onClick={() => setSessionViewId("all")}
                      className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${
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
                        className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${
                          sessionViewId === session.id
                            ? "bg-salon-raspberry text-white"
                            : "bg-[#faf8f5] text-salon-brown/70"
                        }`}
                      >
                        {formatWhen(session.started_at)} · {session.page_path || "/"}
                      </button>
                    ))}
                    </div>
                    <div
                      className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#fffafb] via-[#fffafb]/80 to-transparent"
                      aria-hidden
                    />
                  </div>
                )}
              </div>

              <div
                ref={messagesScrollRef}
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 md:px-6"
              >
                <div className="mx-auto flex max-w-2xl flex-col gap-5 pb-4">
                  {displayMessages.map((row, index) => {
                    const prev = displayMessages[index - 1]
                    const showDivider =
                      sessionViewId === "all" &&
                      selectedGroup.sessions.length > 1 &&
                      (!prev || prev.session.id !== row.session.id)
                    return (
                      <div key={row.message.id} className="flex flex-col gap-4">
                        {showDivider && (
                          <div className="sticky top-0 z-[1] -mx-1 rounded-lg border border-black/[0.06] bg-white/95 px-3 py-2 text-xs text-salon-brown/65 shadow-sm backdrop-blur-sm">
                            <span className="font-mono tabular-nums text-[10px] text-salon-brown/55">
                              {formatCloudWatchTimestamp(row.session.started_at)}
                            </span>
                            <span className="font-semibold text-salon-brown">
                              {" "}
                              · {formatWhen(row.session.started_at)}
                            </span>
                            <span> · {row.session.page_path || "/"}</span>
                            <span> · {row.session.message_count} msgs</span>
                            {row.session.clicked_book_now && (
                              <span className="ml-2 rounded-full bg-salon-raspberry/10 px-2 py-0.5 font-medium text-salon-raspberry">
                                Booked
                              </span>
                            )}
                          </div>
                        )}
                        <MessageBubble message={row.message} />
                      </div>
                    )
                  })}
                  {displayMessages.length === 0 && (
                    <p className="text-sm text-salon-brown/50">No messages in this view yet.</p>
                  )}
                  <div ref={messagesEndRef} />
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {selectedGroup && profileVisitor && (
        <VisitorProfileDrawer
          open={profileDrawerOpen}
          visitor={profileVisitor}
          sessions={selectedGroup.sessions}
          bookedAny={selectedGroup.bookedAny}
          firstBySession={firstUserQuestionBySession}
          onClose={() => setProfileDrawerOpen(false)}
          onEditProfile={() => {
            setProfileDrawerOpen(false)
            openEditVisitor()
          }}
          onSelectSession={(sessionId) => {
            setProfileDrawerOpen(false)
            setSessionViewId(sessionId)
          }}
        />
      )}
    </div>
  )
}