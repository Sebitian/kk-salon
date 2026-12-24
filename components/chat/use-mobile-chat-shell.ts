"use client"

import { useEffect, useState } from "react"

const MOBILE_MEDIA = "(max-width: 639px)"

export function useIsMobileViewport() {
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia(MOBILE_MEDIA)
    const update = () => setIsMobile(mq.matches)
    update()
    mq.addEventListener("change", update)
    return () => mq.removeEventListener("change", update)
  }, [])

  return isMobile
}

export type VisualViewportBox = {
  height: number
  offsetTop: number
  width: number
}

export function useVisualViewportBox(active: boolean): VisualViewportBox | null {
  const [box, setBox] = useState<VisualViewportBox | null>(null)

  useEffect(() => {
    if (!active || typeof window === "undefined") {
      setBox(null)
      return
    }

    const vv = window.visualViewport

    const update = () => {
      if (vv) {
        setBox({
          height: vv.height,
          offsetTop: vv.offsetTop,
          width: vv.width,
        })
      } else {
        setBox({
          height: window.innerHeight,
          offsetTop: 0,
          width: window.innerWidth,
        })
      }
    }

    update()
    vv?.addEventListener("resize", update)
    vv?.addEventListener("scroll", update)
    window.addEventListener("resize", update)

    return () => {
      vv?.removeEventListener("resize", update)
      vv?.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
    }
  }, [active])

  return active ? box : null
}

export function useBodyScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return

    const { body, documentElement } = document
    const prevOverflow = body.style.overflow
    const prevPaddingRight = body.style.paddingRight
    const scrollbarWidth = window.innerWidth - documentElement.clientWidth

    body.style.overflow = "hidden"
    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${scrollbarWidth}px`
    }

    return () => {
      body.style.overflow = prevOverflow
      body.style.paddingRight = prevPaddingRight
    }
  }, [locked])
}