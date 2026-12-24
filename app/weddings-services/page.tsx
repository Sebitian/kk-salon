import type { Metadata } from "next"
import WeddingsServicesHero from "@/components/services/weddings-services-hero"
import ServicesContent from "@/components/services/services-content"
import { WEDDINGS_SERVICES_SECTIONS } from "@/components/services/weddings-services-data"
import JsonLdScript from "@/components/seo/json-ld-script"
import { absoluteUrl, breadcrumbListJsonLd } from "@/lib/site"

export const metadata: Metadata = {
  title: "Weddings & Events | Bridal Hair & Makeup",
  description:
    "Explore our weddings and events menu with in-salon and on-location bridal hair and makeup for brides and bridal parties.",
  alternates: {
    canonical: absoluteUrl("/weddings-services"),
  },
  openGraph: {
    title: "Weddings & Events | Bridal Hair & Makeup",
    description:
      "Bridal hair and makeup services for weddings and events, with in-salon and on-location options.",
    type: "website",
    url: absoluteUrl("/weddings-services"),
    images: [
      {
        url: "https://images.unsplash.com/photo-1519741497674-611481863552?w=1200&h=630&fit=crop",
        width: 1200,
        height: 630,
        alt: "Bridal hair and makeup styling",
      },
    ],
  },
}

const breadcrumbs = breadcrumbListJsonLd([
  { name: "Home", path: "/" },
  { name: "Weddings & Events", path: "/weddings-services" },
])

export default function WeddingsServicesPage() {
  return (
    <>
      <JsonLdScript data={breadcrumbs} />
      <WeddingsServicesHero />
      <ServicesContent
        sections={WEDDINGS_SERVICES_SECTIONS}
        schemaName="Kossof weddings / events"
        schemaDescription="weddings / events menu including in-salon and on-location bridal hair and makeup."
        searchPlaceholder="Try: bridal hair, bridal makeup, on-location..."
        footerCallSchedule={{ tel: "8478216604", numberDisplay: "847-821-6604" }}
      />
    </>
  )
}
