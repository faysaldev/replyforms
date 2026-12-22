"use client"

import "./globals.css"
import { ErrorScreen } from "@/components/app/error-screen"

/** Last resort: replaces the root layout, so it brings its own document and styles. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body className="min-h-svh bg-background font-sans text-foreground">
        <title>Something went wrong · ReplyForms</title>
        <ErrorScreen error={error} retry={retry} className="min-h-svh" />
      </body>
    </html>
  )
}
