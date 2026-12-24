import { FAQ_ITEMS } from "@/lib/faq-data"
import { TEAM_CATEGORIES } from "@/lib/team-data"
import { SERVICES_SECTIONS } from "@/components/services/services-data"
import { SALON_SERVICES_SECTIONS } from "@/components/services/salon-services-data"
import { SPA_SERVICES_SECTIONS } from "@/components/services/spa-services-data"
import { WEDDINGS_SERVICES_SECTIONS } from "@/components/services/weddings-services-data"
import type { ServiceItem, ServicesSection } from "@/components/services/services-data"
import { MANUAL_KNOWLEDGE } from "./manual-knowledge"

function formatServiceItems(items: ServiceItem[], maxItems = 80): string[] {
  const lines: string[] = []
  for (const item of items.slice(0, maxItems)) {
    const duration = item.duration ? ` (${item.duration})` : ""
    const note = item.description ? ` — ${item.description.replace(/\s+/g, " ").slice(0, 120)}` : ""
    lines.push(`- ${item.name}: ${item.price}${duration}${note}`)
  }
  if (items.length > maxItems) {
    lines.push(`- …and ${items.length - maxItems} more items (see website menus for full lists).`)
  }
  return lines
}

function formatSectionBlock(
  label: string,
  pagePath: string,
  sections: ServicesSection[],
  itemBudget = 100,
): string {
  const chunks: string[] = [`## ${label} (${pagePath})`]
  let remaining = itemBudget
  for (const section of sections) {
    chunks.push(`### ${section.title} [${pagePath}#${section.id}]`)
    if (section.intro) chunks.push(section.intro)
    for (const group of section.groups) {
      chunks.push(`#### ${group.title}`)
      if (group.note) chunks.push(group.note)
      const lines = formatServiceItems(group.items, remaining)
      chunks.push(...lines)
      remaining -= lines.length
      if (remaining <= 0) break
    }
    if (remaining <= 0) break
  }
  return chunks.join("\n")
}

function formatTeam(): string {
  const lines = ["## Team (https://kossofsalonspa.com/about#team)"]
  for (const category of TEAM_CATEGORIES) {
    lines.push(`### ${category.label}`)
    for (const member of category.members) {
      const bio = member.description
        ? member.description.replace(/\s+/g, " ").slice(0, 280)
        : ""
      lines.push(`- ${member.name} — ${member.title}${bio ? `. ${bio}` : ""}`)
    }
  }
  return lines.join("\n")
}

function formatFaq(): string {
  const lines = ["## FAQ (https://kossofsalonspa.com/faq)"]
  for (const item of FAQ_ITEMS) {
    lines.push(`Q: ${item.question}`)
    lines.push(`A: ${item.answer}`)
  }
  return lines.join("\n")
}

function formatManual(): string {
  const { promotions, aboutSalon, contact, siteNavigation } = MANUAL_KNOWLEDGE
  const nav = siteNavigation.map((n) => `- ${n.label}: ${n.path}`).join("\n")
  return [
    "## Current promotions & newsletter highlights",
    promotions.title,
    ...promotions.summary.map((s) => `- ${s}`),
    promotions.cta,
    "",
    "## About Kossof Salon Spa",
    aboutSalon.headline,
    ...aboutSalon.story.map((s) => `- ${s}`),
    `Service area: ${aboutSalon.serviceAreas}`,
    "",
    "## Contact",
    `Address: ${contact.address}`,
    `Phone: ${contact.phone}`,
    `Appointments email: ${contact.appointmentsEmail}`,
    `General email: ${contact.generalEmail}`,
    "",
    "## Website navigation",
    nav,
  ].join("\n")
}

/** Serialized salon knowledge for the system prompt (rebuilt on each API request). */
export function buildKnowledgeContext(): string {
  return [
    formatManual(),
    formatFaq(),
    formatTeam(),
    formatSectionBlock("Services hub", "/services", SERVICES_SECTIONS, 40),
    formatSectionBlock("Salon services & pricing", "/salon-services", SALON_SERVICES_SECTIONS, 120),
    formatSectionBlock("Spa services & pricing", "/spa-services", SPA_SERVICES_SECTIONS, 80),
    formatSectionBlock("Weddings & events", "/weddings-services", WEDDINGS_SERVICES_SECTIONS, 40),
    "",
    "Pricing notes: Website prices are starting points for this Q&A phase. Final pricing may vary by stylist level, hair length, density, or consultation outcomes.",
  ].join("\n\n")
}