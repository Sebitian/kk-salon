/** Deterministic 4-char uppercase suffix for anonymous visitor labels. */
export function visitorLabelSuffix(visitorId: string): string {
  let hash = 2166136261
  for (let i = 0; i < visitorId.length; i++) {
    hash ^= visitorId.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(16).toUpperCase().padStart(4, "0").slice(0, 4)
}

export function visitorLabelFromId(visitorId: string): string {
  return `Visitor #${visitorLabelSuffix(visitorId)}`
}