/** Smooth scrolling, unless the person asked their system for less motion. */
export const scrollBehavior = (): ScrollBehavior =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"

export function scrollToElement(id: string, block: ScrollLogicalPosition = "center") {
  document.getElementById(id)?.scrollIntoView({ block, behavior: scrollBehavior() })
}
