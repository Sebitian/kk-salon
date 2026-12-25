"use client"

export default function LocationMap() {
  return (
    <div className="rounded-lg overflow-hidden shadow-md h-[400px]">
      <iframe
        src="https://maps.google.com/maps?q=Kossof+Salon+Spa%2C+185+N+Milwaukee+Ave+Suite+120%2C+Lincolnshire%2C+IL+60069&t=&z=15&ie=UTF8&iwloc=&output=embed"
        width="100%"
        height="100%"
        style={{ border: 0 }}
        allowFullScreen
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        title="Kossof Salon Spa Location - 185 N Milwaukee Ave Suite 120, Lincolnshire, IL 60069"
      />
    </div>
  )
}
