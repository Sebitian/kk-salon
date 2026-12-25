import type { Metadata } from "next"
import GalleryGrid from "@/components/gallery/gallery-grid"
import GalleryBanner from "@/components/gallery/gallery-banner"
import JsonLdScript from "@/components/seo/json-ld-script"
import { absoluteUrl, breadcrumbListJsonLd } from "@/lib/site"

export const metadata: Metadata = {
  title: "Gallery | Hair, Nails & Spa Work",
  description:
    "View our gallery of hair, nails, and beauty work from Kossof Salon Spa.",
  alternates: {
    canonical: absoluteUrl("/gallery"),
  },
  openGraph: {
    title: "Gallery | Hair, Nails & Spa Work",
    description: "Hair, nail, and spa portfolio from Kossof Salon Spa in Lincolnshire, IL.",
    url: absoluteUrl("/gallery"),
    type: "website",
  },
}

const breadcrumbs = breadcrumbListJsonLd([
  { name: "Home", path: "/" },
  { name: "Gallery", path: "/gallery" },
])

export default function GalleryPage() {
  return (
    <>
      <JsonLdScript data={breadcrumbs} />
      <GalleryBanner />
      <div className="py-16">
        <div className="container-custom">
          <GalleryGrid />
        </div>
      </div>
    </>
  )
}
