"use client"

import type { ChatPassiveContext, ChatUtmParams, DeviceType } from "@/lib/chatbot/passive-context"

export const CHAT_UTM_STORAGE_KEY = "kossof-chat-utm-v1"

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign"] as const

export function captureUtmToSessionStorage(searchParams?: URLSearchParams): void {
  if (typeof window === "undefined") return
  const params = searchParams ?? new URLSearchParams(window.location.search)
  const utm: ChatUtmParams = {}
  for (const key of UTM_KEYS) {
    const value = params.get(key)?.trim()
    if (value) utm[key] = value.slice(0, 120)
  }
  if (Object.keys(utm).length === 0) return
  try {
    sessionStorage.setItem(CHAT_UTM_STORAGE_KEY, JSON.stringify(utm))
  } catch {
    // ignore
  }
}

function readStoredUtm(): ChatUtmParams | undefined {
  if (typeof window === "undefined") return undefined
  try {
    const raw = sessionStorage.getItem(CHAT_UTM_STORAGE_KEY)
    if (!raw) return undefined
    const parsed = JSON.parse(raw) as ChatUtmParams
    return parsed && typeof parsed === "object" ? parsed : undefined
  } catch {
    return undefined
  }
}

function sanitizeReferrerForClient(referrer: string): string | undefined {
  const trimmed = referrer.trim()
  if (!trimmed) return undefined
  try {
    const url = new URL(trimmed)
    if (url.origin === window.location.origin) return undefined
    return url.href.slice(0, 512)
  } catch {
    return trimmed.slice(0, 512)
  }
}

export function detectDeviceType(): DeviceType {
  if (typeof window === "undefined") return "desktop"
  const coarse = window.matchMedia?.("(max-width: 767px)")?.matches
  return coarse ? "mobile" : "desktop"
}

export function buildChatPassiveContext(pagePath: string): ChatPassiveContext {
  captureUtmToSessionStorage()
  return {
    pagePath,
    referrer:
      typeof document !== "undefined"
        ? sanitizeReferrerForClient(document.referrer)
        : undefined,
    utm: readStoredUtm(),
    deviceType: detectDeviceType(),
  }
}