/**
 * Manual refresh content for the AI assistant.
 * Update this file when monthly promotions, newsletters, or About/salon story copy changes.
 */
export const MANUAL_KNOWLEDGE = {
  promotions: {
    title: "New Year, New Glow (January promotion)",
    publishedThrough: "January 2026 and related winter offers",
    summary: [
      "25% off all retail products January 12–26 during the First Annual Product Sales Event (haircare, skincare, and beauty essentials).",
      "December Bonus Gift Cards purchased in December are active January 2 through February 28 and are redeemable toward services only (not products).",
      "Book your January refresh—from haircuts to relaxing massages—online or by phone.",
    ],
    cta: "See the promotions popup on the website or call 847-821-6604 for details.",
  },
  aboutSalon: {
    headline: "Luxury, Beauty, and Experience",
    story: [
      "Kossof Salon Spa was created by co-founders Keeley Kossof and Amy Kraaz, built on the Kossof legacy of excellence spanning more than 50 years.",
      "Keeley and Amy developed their careers alongside Keeley's father, Teddie Kossof, at the renowned Teddie Kossof Salon Spa before opening this Lincolnshire destination.",
      "The salon delivers elevated hair, nail, and spa services with a personalized, guest-first experience at 185 N Milwaukee Avenue, Suite 120, Lincolnshire, IL.",
    ],
    serviceAreas:
      "Lincolnshire and North Shore communities including Buffalo Grove, Deerfield, Lake Forest, Bannockburn, and Riverwoods.",
  },
  contact: {
    address: "185 N Milwaukee Avenue, Suite 120, Lincolnshire, IL 60069",
    phone: "847-821-6604",
    appointmentsEmail: "frontdesk@kossofsalonspa.com",
    generalEmail: "info@kossofsalonspa.com",
  },
  siteNavigation: [
    { label: "Home", path: "/" },
    { label: "About", path: "/about" },
    { label: "Services overview", path: "/services" },
    { label: "Salon services & pricing", path: "/salon-services" },
    { label: "Spa services & pricing", path: "/spa-services" },
    { label: "Weddings & events", path: "/weddings-services" },
    { label: "FAQ", path: "/faq" },
    { label: "Gallery", path: "/gallery" },
    { label: "Products", path: "/products" },
    { label: "Book online (Mangomint)", path: "https://booking.mangomint.com/kossofsalonspa" },
  ],
} as const