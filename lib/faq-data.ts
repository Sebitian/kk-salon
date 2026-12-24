import { SALON_LANGUAGES_SENTENCE } from "@/lib/languages"

export type FaqItem = {
  question: string
  answer: string
  showLanguages?: boolean
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    question: "How do I book an appointment at Kossof Salon Spa?",
    answer:
      "You can book online at booking.mangomint.com/kossofsalonspa or call 847-821-6604. For appointment and scheduling questions, email frontdesk@kossofsalonspa.com. For updates and social contact options, you can also use the links in our website footer.",
  },
  {
    question: "What services do you offer at Kossof Salon Spa?",
    answer:
      "We offer salon services (haircuts, color, treatments, retexturizing, nails, waxing, lashes + brows, and makeup), spa services (facials, advanced facial treatments, body treatments, body wraps, and massage therapies), and weddings / events (bridal hair and makeup with in-salon and on-location options).",
  },
  {
    question: "Do new color or extension clients need a consultation?",
    answer:
      "Yes. We provide a complimentary 15-minute consultation for new color and extension clients to review hair history, goals, and service planning before booking major color or extension work.",
  },
  {
    question: "How should I prepare for wedding hair and makeup appointments?",
    answer:
      "For makeup appointments, please arrive with a clean face. For formal hair styling in bridal party services, hair should be clean and dry.",
  },
  {
    question: "Is there an extra fee for on-location wedding services?",
    answer:
      "Yes. Out-of-salon wedding services include a $250 out-of-salon fee plus 18% gratuity.",
  },
  {
    question: "What is your cancellation and rescheduling policy?",
    answer:
      "We require at least 24 hours notice for cancellations or rescheduling. Changes made with less than 24 hours notice, including no-shows, incur a 50% service charge that must be paid before future appointments are booked.",
  },
  {
    question: "Where is Kossof Salon Spa located?",
    answer:
      "Kossof Salon Spa is located at 185 N Milwaukee Avenue, Suite 120, Lincolnshire, IL 60069.",
  },
  {
    question: "What languages do you speak at the salon?",
    answer: `Our team speaks ${SALON_LANGUAGES_SENTENCE}.`,
    showLanguages: true,
  },
  {
    question: "What are your salon hours?",
    answer:
      "We are closed Monday. Tuesday, Wednesday, and Thursday: 9:00 AM to 7:00 PM. Friday: 9:00 AM to 6:00 PM. Saturday: 9:00 AM to 5:00 PM. Sunday: 9:00 AM to 3:00 PM.",
  },
]