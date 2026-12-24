import type { Metadata } from "next"
import SpaServicesHero from "@/components/services/spa-services-hero"
import ServicesContent from "@/components/services/services-content"
import { SPA_SERVICES_SECTIONS } from "@/components/services/spa-services-data"
import JsonLdScript from "@/components/seo/json-ld-script"
import { absoluteUrl, breadcrumbListJsonLd } from "@/lib/site"

export const metadata: Metadata = {
  title: "Spa Services & Pricing | Facials, Massage & Body",
  description:
    "Explore our full menu of luxury spa services: lash extensions, waxing, lashes + brows, makeup artistry, facials, advanced facial treatments, body treatments, massage therapies, and spa enhancements.",
  alternates: {
    canonical: absoluteUrl("/spa-services"),
  },
  openGraph: {
    title: "Spa Services & Pricing | Facials, Massage & Body",
    description:
      "Luxury spa services including makeup artistry, facials, body treatments, and massage therapies. View our full pricing menu and book your appointment.",
    type: "website",
    url: absoluteUrl("/spa-services"),
    images: [
      {
        url: "https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=1200&h=630&fit=crop",
        width: 1200,
        height: 630,
        alt: "Luxury spa treatment setting",
      },
    ],
  },
}

const breadcrumbs = breadcrumbListJsonLd([
  { name: "Home", path: "/" },
  { name: "Spa Services", path: "/spa-services" },
])

export default function SpaServicesPage() {
  return (
    <>
      <JsonLdScript data={breadcrumbs} />
      <SpaServicesHero />
      <ServicesContent
        sections={SPA_SERVICES_SECTIONS}
        schemaName="Kossof Spa Services"
        schemaDescription="Full spa service menu including lash extensions, waxing, lashes + brows, makeup artistry, facials, advanced facial treatments, body treatments, body wraps, and massage therapies."
        searchPlaceholder="Try: massage, facial, makeup, body wrap, scrub..."
        showBookingEmbedCta={false}
      />
    </>
  )
}
