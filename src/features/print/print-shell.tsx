"use client"

import { PrinterIcon } from "lucide-react"
import { usePathname } from "next/navigation"
import { useEffect, useRef, type ReactNode } from "react"
import { Logo } from "@/components/app/logo"
import { FullPageLoader } from "@/components/app/full-page-loader"
import { Button } from "@/components/ui/button"
import { endSession } from "@/features/auth/session"
import { useMe } from "@/features/users/api"

/**
 * Paper layout for "Print / Save as PDF". The browser's PDF engine does the rendering,
 * so there's no server-side PDF dependency and the output matches what's on screen.
 */
export function PrintShell({ ready, title, children }: { ready: boolean; title: string; children: ReactNode }) {
  const me = useMe()
  const pathname = usePathname()
  const printed = useRef(false)

  useEffect(() => {
    if (me.data === null) void endSession(pathname)
  }, [me.data, pathname])

  // Open the print dialog once, after content and fonts are in place.
  useEffect(() => {
    if (!ready || printed.current) return
    printed.current = true
    document.title = `${title} · ReplyForms`
    const t = setTimeout(() => void document.fonts.ready.then(() => window.print()), 400)
    return () => clearTimeout(t)
  }, [ready, title])

  if (!me.data) return <FullPageLoader />

  return (
    <div className="min-h-svh bg-muted/40 py-8 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-3xl items-center justify-between px-4 print:hidden">
        <Logo className="w-32" />
        <Button onClick={() => window.print()}>
          <PrinterIcon data-icon="inline-start" /> Print / Save as PDF
        </Button>
      </div>
      <article className="mx-auto max-w-3xl bg-background px-10 py-12 shadow-sm print:max-w-none print:px-0 print:py-0 print:shadow-none">{children}</article>
    </div>
  )
}
