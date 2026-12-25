const CLOUD_NAME = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || "YOUR_CLOUD_NAME"

const BASE_URL = `https://res.cloudinary.com/${CLOUD_NAME}`

export function cloudinaryImage(publicId: string, transforms = "f_auto,q_auto") {
  return `${BASE_URL}/image/upload/${transforms}/${publicId}`
}

const OG_IMAGE_TRANSFORMS = "f_auto,q_auto,w_1200,h_630,c_fill"

/** Open Graph / Twitter card image (1200×630) from Cloudinary */
export function openGraphCloudinaryImage(publicId: string) {
  return cloudinaryImage(publicId, OG_IMAGE_TRANSFORMS)
}

export function openGraphImageMeta(publicId: string, alt: string) {
  return {
    url: openGraphCloudinaryImage(publicId),
    width: 1200,
    height: 630,
    alt,
  } as const
}

export function cloudinaryVideo(publicId: string, transforms = "f_auto,q_auto:best") {
  return `${BASE_URL}/video/upload/${transforms}/${publicId}`
}

export const IMAGES = {
  gallery1: cloudinaryImage("gallery1_kt0qji"),
  gallery2: cloudinaryImage("gallery2_v0r6bc"),
  gallery3: cloudinaryImage("gallery3_v7xoq8"),
  gallery4: cloudinaryImage("gallery4_cdhy9i"),
  tymo: cloudinaryImage("tymo_f4k3ch"),
  aliPazani: cloudinaryImage("ali-pazani_gha7fa"),
  rosa: cloudinaryImage("rosa_kkvcqt"),
  mostafa: cloudinaryImage("mostafa_kfeeq9"),
  nathan: cloudinaryImage("dude_hair_mfwg0n"),
  kyAmy: cloudinaryImage("ky_amy_acowvc"),
  keeleyAmy: cloudinaryImage("ky_amy2_zyvx0j"),
  faqBg: cloudinaryImage("faq_bg_qjxse4"),
  logoWhite: cloudinaryImage("logo-white_tbrhkx"),
  logoBlackNobg: cloudinaryImage("logo-black-nobg_an8p1f"),
  logoBold: cloudinaryImage("logo-bold_ujafyd"),
  currentPromotions: cloudinaryImage("january_2027_promotions"),
  klogo: "/klogo.png",
  gif1: cloudinaryImage("gif1_xzeqcx"),
} as const

export const VIDEOS = {
  services: cloudinaryVideo("services_nepyjr"),
  salonTour: cloudinaryVideo("salon_tour_xm3k2p"),
  kossofProductsFinal: cloudinaryVideo("Kossof_Products_Final"),
  kossofProductsFinalAlt: cloudinaryVideo("Kossof.Products.Final_1_dvjdyq"),
  kossofMoroccanFinal: cloudinaryVideo("Kossof.Moroccan.Final"),
  kossofFarmhouseFreshFinal: cloudinaryVideo("Kossof.FarmhouseFresh.Final"),
} as const
