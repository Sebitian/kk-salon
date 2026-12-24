export type ChatFunnelStage =
  | "browsing"
  | "pricing_inquiry"
  | "stylist_inquiry"
  | "booking_intent"
  | "general"

const TOPIC_RULES: { topic: string; pattern: RegExp }[] = [
  { topic: "booking", pattern: /\b(book|appointment|schedule|availability|cancel|reschedul)\w*/i },
  { topic: "hair_color", pattern: /\b(color|balayage|highlight|blonde|brunette|correct)\w*/i },
  { topic: "haircut", pattern: /\b(cut|haircut|trim|style|bangs)\w*/i },
  { topic: "spa_facial", pattern: /\b(facial|skin|peel|derma)\w*/i },
  { topic: "massage", pattern: /\b(massage|body treatment|wrap)\w*/i },
  { topic: "nails", pattern: /\b(manicure|pedicure|nail|gel)\w*/i },
  { topic: "wedding", pattern: /\b(wedding|bridal|bride|event)\w*/i },
  { topic: "promotions", pattern: /\b(promo|special|discount|sale|gift card|newsletter)\w*/i },
  { topic: "location_hours", pattern: /\b(hour|open|close|address|location|parking|where)\w*/i },
  { topic: "team", pattern: /\b(stylist|colorist|therapist|who|team|joanna|keeley|amy)\w*/i },
  { topic: "pricing", pattern: /\b(price|cost|how much|\$)\w*/i },
]

export function inferTopicCategory(message: string): string {
  for (const rule of TOPIC_RULES) {
    if (rule.pattern.test(message)) return rule.topic
  }
  return "general"
}

export function inferFunnelStage(message: string, topic: string): ChatFunnelStage {
  if (TOPIC_RULES[0].pattern.test(message) || /\bready to book\b/i.test(message)) {
    return "booking_intent"
  }
  if (topic === "team" || /\bwhich stylist\b/i.test(message)) return "stylist_inquiry"
  if (topic === "pricing" || /\bhow much\b/i.test(message)) return "pricing_inquiry"
  if (topic === "general") return "general"
  return "browsing"
}