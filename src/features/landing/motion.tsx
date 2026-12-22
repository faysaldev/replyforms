"use client"

import { useEffect } from "react"

// Scope all scroll effects to this route and undo inline styles on navigation
// or a live change to the system motion preference.
export function ScrollEffects() {
  useEffect(() => {
    let disposed = false
    let revert: (() => void) | undefined
    async function setup() {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")])
      if (disposed) return
      gsap.registerPlugin(ScrollTrigger)
      const media = gsap.matchMedia()
      revert = () => media.revert()
      media.add("(prefers-reduced-motion: no-preference)", () => {
        const hero = { trigger: ".rf-hero", start: "top top", end: "bottom top", scrub: 0.6 }
        gsap.to(".rf-flight", { xPercent: 35, yPercent: -75, rotate: -15, ease: "none", scrollTrigger: hero })
        gsap.to(".rf-land", { yPercent: 14, ease: "none", scrollTrigger: hero })
        gsap.fromTo(
          ".rf-stage",
          { transformPerspective: 1800, scale: 0.96, rotateX: 5 },
          {
            scale: 1,
            rotateX: 0,
            ease: "none",
            scrollTrigger: { trigger: ".rf-stage", start: "clamp(top 70%)", end: "top 19%", scrub: 0.5 },
          },
        )
        // Animate a copy of the field, leaving the interactive controls in place.
        const drag = gsap.timeline({ scrollTrigger: { trigger: ".rf-stage", start: "clamp(top 51%)", end: "top 17%", scrub: 0.35 } })
        drag
          .fromTo(
            ".rf-moving-field",
            { autoAlpha: 0, left: "13%", top: "40%", rotation: -5 },
            { autoAlpha: 1, left: "22%", top: "42%", duration: 0.22 },
          )
          .to(".rf-moving-field", { left: "50%", top: "61%", rotation: 3, ease: "power1.inOut", duration: 0.65 })
          .to(".rf-moving-field", { scale: 0.9, autoAlpha: 0, duration: 0.15 })
        gsap.fromTo(
          ".rf-path",
          { strokeDashoffset: 1 },
          { strokeDashoffset: 0, ease: "none", scrollTrigger: { trigger: ".rf-process", start: "top 89%", end: "center 45%", scrub: 0.5 } },
        )
        gsap.from(".rf-finale .rf-plane", {
          xPercent: -110,
          yPercent: 18,
          rotation: -22,
          scrollTrigger: { trigger: ".rf-finale", start: "top bottom", end: "center 60%", scrub: 0.7 },
        })
      })
    }
    void setup()
    return () => {
      disposed = true
      revert?.()
    }
  }, [])
  return null
}
