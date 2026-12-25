export const SITE_URL = "https://www.kossofsalonspa.com"

export const SITE_NAME = "Kossof Salon Spa"

export const LOGO_ABSOLUTE_URL = `${SITE_URL}/klogo.png`

/** Google Maps search for NAP-consistent business location */
export const GOOGLE_MAPS_SEARCH_URL =
  "https://www.google.com/maps/search/?api=1&query=Kossof+Salon+Spa+185+N+Milwaukee+Ave+Lincolnshire+IL+60069"

export const INDEXABLE_ROUTES = [
  "/",
  "/about",
  "/salon-services",
  "/spa-services",
  "/weddings-services",
  "/products",
  "/faq",
  "/gallery",
] as const

export function absoluteUrl(path: string): string {
  if (path === "/" || path === "") return SITE_URL
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`
}

export type BreadcrumbItem = { name: string; path: string }

export function breadcrumbListJsonLd(items: BreadcrumbItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  }
}