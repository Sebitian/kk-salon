import type { MetadataRoute } from "next"
import { absoluteUrl, INDEXABLE_ROUTES } from "@/lib/site"

const routeMeta: Record<
  (typeof INDEXABLE_ROUTES)[number],
  { changeFrequency: MetadataRoute.Sitemap[0]["changeFrequency"]; priority: number }
> = {
  "/": { changeFrequency: "weekly", priority: 1 },
  "/about": { changeFrequency: "monthly", priority: 0.9 },
  "/salon-services": { changeFrequency: "weekly", priority: 0.9 },
  "/spa-services": { changeFrequency: "weekly", priority: 0.9 },
  "/weddings-services": { changeFrequency: "monthly", priority: 0.8 },
  "/products": { changeFrequency: "weekly", priority: 0.7 },
  "/faq": { changeFrequency: "monthly", priority: 0.7 },
  "/gallery": { changeFrequency: "monthly", priority: 0.6 },
}

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date()

  return INDEXABLE_ROUTES.map((route) => {
    const meta = routeMeta[route]
    return {
      url: absoluteUrl(route),
      lastModified,
      changeFrequency: meta.changeFrequency,
      priority: meta.priority,
    }
  })
}