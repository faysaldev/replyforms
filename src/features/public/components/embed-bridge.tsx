"use client"

import { useEffect } from "react"

/** Tells the embedding page (public/embed.js) our height, so the iframe never scrolls. */
export function EmbedBridge({ slug }: { slug: string }) {
  useEffect(() => {
    if (window.parent === window) return
    let last = 0
    const post = () => {
      const height = Math.ceil(document.documentElement.scrollHeight)
      if (height === last) return
      last = height
      window.parent.postMessage({ type: "replyforms:resize", slug, height }, "*")
    }
    const observer = new ResizeObserver(post)
    observer.observe(document.body)
    post()
    return () => observer.disconnect()
  }, [slug])
  return null
}

export function notifySubmitted(slug: string) {
  if (window.parent !== window) window.parent.postMessage({ type: "replyforms:submitted", slug }, "*")
}
