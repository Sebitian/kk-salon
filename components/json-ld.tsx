import { SALON_LANGUAGE_NAMES } from "@/lib/languages"
import { LOGO_ABSOLUTE_URL, SITE_URL } from "@/lib/site"

export default function JsonLd() {
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
    {
      "@type": "WebSite",
      "name": "Kossof Salon Spa",
      "url": SITE_URL,
      "description": "Kossof Salon Spa in Lincolnshire, IL offers luxury hair, nail, and beauty services."
    },
    {
      "@type": ["BeautySalon", "HairSalon"],
      "name": "Kossof Salon Spa",
      "image": LOGO_ABSOLUTE_URL,
      "url": SITE_URL,
      "telephone": "847-821-6604",
      "email": "info@kossofsalonspa.com",
      "address": {
        "@type": "PostalAddress",
        "streetAddress": "185 N Milwaukee Avenue, Ste. 120",
        "addressLocality": "Lincolnshire",
        "addressRegion": "IL",
        "postalCode": "60069",
        "addressCountry": "US"
      },
      "openingHoursSpecification": [
        {
          "@type": "OpeningHoursSpecification",
          "dayOfWeek": ["Tuesday", "Wednesday", "Thursday"],
          "opens": "09:00",
          "closes": "19:00"
        },
        {
          "@type": "OpeningHoursSpecification",
          "dayOfWeek": "Friday",
          "opens": "09:00",
          "closes": "18:00"
        },
        {
          "@type": "OpeningHoursSpecification",
          "dayOfWeek": "Saturday",
          "opens": "09:00",
          "closes": "17:00"
        },
        {
          "@type": "OpeningHoursSpecification",
          "dayOfWeek": "Sunday",
          "opens": "09:00",
          "closes": "15:00"
        }
      ],
      "sameAs": [
        "https://www.facebook.com/people/Kossof-Salon-Spa/61582500130935/",
        "https://www.instagram.com/kossof_salonspa/",
        "https://www.tiktok.com/@kossof.salon.spa"
      ],
      "priceRange": "$$",
      "availableLanguage": SALON_LANGUAGE_NAMES
    }
    ],
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  )
}