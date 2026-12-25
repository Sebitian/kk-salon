import type { Metadata } from "next"
import SalonServicesHero from "@/components/services/salon-services-hero"
import ServicesContent from "@/components/services/services-content"
import { SALON_SERVICES_SECTIONS } from "@/components/services/salon-services-data"
import JsonLdScript from "@/components/seo/json-ld-script"
import { openGraphImageMeta } from "@/lib/cloudinary"
import { absoluteUrl, breadcrumbListJsonLd } from "@/lib/site"

const salonOgImage = openGraphImageMeta(
  "HAIRCUT_zic5ay",
  "Precision haircut and styling at Kossof Salon Spa in Lincolnshire, IL",
)

export const metadata: Metadata = {
  title: "Salon Services & Pricing | Hair & Nails",
  description:
    "Explore our full menu of luxury salon services: haircuts, color, treatments, retexturizing, and nails.",
  alternates: {
    canonical: absoluteUrl("/salon-services"),
  },
  openGraph: {
    title: "Salon Services & Pricing | Hair & Nails",
    description:
      "Luxury salon services across hair, nails, and beauty. View our full pricing menu and book your appointment.",
    type: "website",
    url: absoluteUrl("/salon-services"),
    images: [salonOgImage],
  },
  twitter: {
    card: "summary_large_image",
    title: "Salon Services & Pricing | Hair & Nails",
    description:
      "Luxury salon services across hair, nails, and beauty. View our full pricing menu and book your appointment.",
    images: [salonOgImage.url],
  },
}

const breadcrumbs = breadcrumbListJsonLd([
  { name: "Home", path: "/" },
  { name: "Salon Services", path: "/salon-services" },
])

export default function SalonServicesPage() {
  return (
    <>
      <JsonLdScript data={breadcrumbs} />
      <SalonServicesHero />
      <ServicesContent
        sections={SALON_SERVICES_SECTIONS}
        schemaName="Kossof Salon Services"
        schemaDescription="Full salon service menu including haircuts, color, treatments, and nails."
        searchPlaceholder="Try: balayage, keratin, manicure, waxing..."
        showSectionNav={false}
        showBookingEmbedCta={false}
      />
    </>
  )
}
