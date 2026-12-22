"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/features/i18n/context"
import { loadTags, type Tracking } from "../visit-tags"

const key = (slug: string) => `ff:consent:${slug}`
function savedChoice(slug: string): "yes" | "no" | null {
  try {
    const value = localStorage.getItem(key(slug))
    return value === "yes" || value === "no" ? value : null
  } catch {
    return null
  }
}

/** Google Analytics, Meta Pixel and (on their own domain) Tag Manager of the form's owner. When consent is asked, nothing loads before a yes. */
export function VisitTracking({ slug, tracking, ownDomain }: { slug: string; tracking: Tracking; ownDomain: boolean }) {
  const { m } = useI18n()
  const [asking, setAsking] = useState(false)
  const used = Boolean(tracking.googleAnalyticsId || tracking.metaPixelId || (ownDomain && tracking.googleTagManagerId))

  useEffect(() => {
    if (!used) return
    const choice = tracking.askConsent ? savedChoice(slug) : "yes"
    if (choice === "yes") loadTags(tracking, ownDomain)
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the saved choice only exists in the browser
    else if (choice === null) setAsking(true)
  }, [used, slug, tracking, ownDomain])

  if (!asking) return null
  const answer = (choice: "yes" | "no") => {
    try {
      localStorage.setItem(key(slug), choice)
    } catch {
      /* storage blocked: we ask again next time */
    }
    if (choice === "yes") loadTags(tracking, ownDomain)
    setAsking(false)
  }
  return (
    <section
      aria-label={m.consentTitle}
      className="sticky bottom-3 z-10 mt-8 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border bg-background p-4 text-foreground shadow-lg"
    >
      <p className="min-w-48 flex-1 text-sm">{m.consentText}</p>
      {/* Same size and look: saying no must be as easy as saying yes. */}
      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={() => answer("no")}>
          {m.decline}
        </Button>
        <Button type="button" variant="outline" onClick={() => answer("yes")}>
          {m.allow}
        </Button>
      </div>
    </section>
  )
}
