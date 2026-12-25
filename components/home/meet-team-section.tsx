"use client"

import { usePathname } from "next/navigation"
import Image from "next/image"
import Link from "next/link"
import { useState } from "react"
import { Instagram } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { TEAM_CATEGORIES, teamPortraitAlt, type TeamMember } from "@/lib/team-data"

export default function MeetTeamSection() {
  const pathname = usePathname()
  const onAboutPage = pathname === "/about"
  const [bioMember, setBioMember] = useState<TeamMember | null>(null)
  const PageHeading = onAboutPage ? "h1" : "h2"

  return (
    <section id="our-experts" className="pt-0 pb-24 px-4 bg-[#faf8f5]">
      <div className="container mx-auto max-w-7xl">
        <div
          className="flex flex-col items-center space-y-14"
          style={{ fontFamily: "var(--font-montserrat), sans-serif" }}
        >
          <div className="text-center space-y-4">
            <PageHeading className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-salon-brown">
              Our Experts
            </PageHeading>
            <div className="w-24 h-1 bg-salon-blue mx-auto mt-3" />
            <p className="text-salon-brown/80 text-base lg:text-lg leading-relaxed max-w-3xl mx-auto italic font-light pt-2">
              Our vision is to deliver <strong>Luxury, Beauty, and Experience</strong> in every visit—within a welcoming,
              fun, and social environment supported by top-notch hospitality and exceptional service.
            </p>
          </div>

          <div className="w-full space-y-16">
            {TEAM_CATEGORIES.map((category) => (
              <div key={category.id} className="w-full">
                <div className="flex items-center gap-4 justify-center mb-10">
                  <span className="h-px flex-1 max-w-[120px] bg-salon-brown/40" aria-hidden />
                  <h3 className="text-sm sm:text-base font-semibold tracking-[0.2em] uppercase text-salon-brown whitespace-nowrap px-2">
                    {category.label}
                  </h3>
                  <span className="h-px flex-1 max-w-[120px] bg-salon-brown/40" aria-hidden />
                </div>
                <ul className="flex flex-wrap justify-center gap-x-6 gap-y-10 list-none p-0 m-0">
                  {category.members.map((member) => {
                    const hasBio = member.description.trim().length > 0
                    return (
                      <li
                        key={member.id}
                        className="flex flex-col items-center text-center w-[min(220px,calc((100%-1.5rem)/2))] sm:w-[min(220px,calc((100%-3rem)/3))] lg:w-[min(220px,calc((100%-4.5rem)/4))]"
                      >
                        <div className="w-full overflow-hidden rounded-sm shadow-md border border-salon-brown/10 bg-white">
                          <button
                            type="button"
                            onClick={() => setBioMember(member)}
                            className="relative block w-full cursor-pointer aspect-[4/5] focus:outline-none focus-visible:ring-2 focus-visible:ring-salon-blue focus-visible:ring-offset-2"
                            aria-label={
                              hasBio ? `Read bio for ${member.name}` : `View ${member.name}`
                            }
                          >
                            {member.imageUrl ? (
                            <Image
                              src={member.imageUrl}
                              alt={teamPortraitAlt(member)}
                              fill
                              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                              className="object-cover object-top pointer-events-none select-none"
                              draggable={false}
                            />
                          ) : (
                            <div
                              className="absolute inset-0 bg-[#faf8f5]"
                              aria-hidden
                            />
                          )}
                          </button>
                        </div>
                        <div className="mt-4 flex items-center justify-center gap-2 min-h-[1.25rem]">
                          <p className="font-bold text-black text-sm sm:text-base leading-tight">{member.name}</p>
                          {member.instagram ? (
                            <a
                              href={member.instagram}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="shrink-0 text-[#E4405F] hover:opacity-80 transition-opacity"
                              aria-label={`${member.name} on Instagram`}
                            >
                              <Instagram className="h-[1.05rem] w-[1.05rem] sm:h-5 sm:w-5" aria-hidden />
                            </a>
                          ) : null}
                        </div>
                        <p className="mt-1 text-black/90 text-xs sm:text-sm font-normal leading-snug px-1">
                          {member.title}
                        </p>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            {!onAboutPage && (
              <Link
                href="/about#our-experts"
                className="inline-flex items-center justify-center bg-white text-salon-brown border border-salon-brown/20 px-6 py-3 rounded-sm text-xs sm:text-sm font-semibold tracking-widest uppercase hover:border-salon-blue/60 transition-colors"
              >
                Meet Our Experts
              </Link>
            )}
            <Link
              href="https://booking.mangomint.com/kossofsalonspa"
              className="inline-flex items-center justify-center bg-salon-raspberry text-white px-6 py-3 rounded-sm text-xs sm:text-sm font-semibold tracking-widest uppercase hover:bg-salon-raspberry/90 transition-colors"
            >
              Book With Our Team
            </Link>
            <Link
              href="/salon-services"
              className="inline-flex items-center justify-center bg-white text-salon-brown border border-salon-brown/20 px-6 py-3 rounded-sm text-xs sm:text-sm font-semibold tracking-widest uppercase hover:border-salon-blue/60 transition-colors"
            >
              Browse Services
            </Link>
          </div>
        </div>
      </div>

      <Dialog open={bioMember !== null} onOpenChange={(open) => !open && setBioMember(null)}>
        <DialogContent className="max-h-[min(85vh,720px)] overflow-y-auto max-w-lg sm:max-w-xl border-salon-brown/15">
          {bioMember && (
            <>
              <DialogHeader>
                <DialogTitle className="text-salon-brown text-xl font-bold tracking-wide">
                  <span className="inline-flex flex-wrap items-center gap-2">
                    {bioMember.name}
                    {bioMember.instagram ? (
                      <a
                        href={bioMember.instagram}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex text-[#E4405F] hover:opacity-80 transition-opacity"
                        aria-label={`${bioMember.name} on Instagram`}
                      >
                        <Instagram className="h-6 w-6" aria-hidden />
                      </a>
                    ) : null}
                  </span>
                  <span className="block text-sm font-normal text-black mt-1">{bioMember.title}</span>
                </DialogTitle>
              </DialogHeader>
              {bioMember.description.trim() ? (
                <div className="leading-relaxed text-sm sm:text-base font-normal text-black space-y-3 pt-2">
                  {bioMember.description.split("\n\n").map((paragraph, i) => (
                    <p key={i} className="text-black">
                      {paragraph}
                    </p>
                  ))}
                </div>
              ) : null}
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  )
}
