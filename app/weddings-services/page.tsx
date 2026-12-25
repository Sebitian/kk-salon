import type { Metadata } from "next"
import WeddingsServicesHero from "@/components/services/weddings-services-hero"
import ServicesContent from "@/components/services/services-content"
import { WEDDINGS_SERVICES_SECTIONS } from "@/components/services/weddings-services-data"
import JsonLdScript from "@/components/seo/json-ld-script"
import { openGraphImageMeta } from "@/lib/cloudinary"
import { absoluteUrl, breadcrumbListJsonLd } from "@/lib/site"

const weddingsOgImage = openGraphImageMeta(
  "HAIRSTYLE_wir8yz",
  "Bridal and formal hairstyling at Kossof Salon Spa in Lincolnshire, IL",
)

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
    images: [weddingsOgImage],
  },
  twitter: {
    card: "summary_large_image",
    title: "Weddings & Events | Bridal Hair & Makeup",
    description:
      "Bridal hair and makeup services for weddings and events, with in-salon and on-location options.",
    images: [weddingsOgImage.url],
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
