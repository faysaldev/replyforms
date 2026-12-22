"use client"

import { DownloadIcon } from "lucide-react"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

const OPTIONS = { margin: 2, errorCorrectionLevel: "M" } as const

function save(href: string, name: string) {
  const a = document.createElement("a")
  a.href = href
  a.download = name
  a.click()
}

/** The link as a QR code. Made in the browser: the link goes to no third party. */
export function QrCode({ link, name }: { link: string; name: string }) {
  const [code, setCode] = useState<{ link: string; svg: string | null } | null>(null)
  const file =
    name
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-|-$/g, "")
      .toLowerCase() || "form"

  useEffect(() => {
    let current = true
    void import("qrcode")
      .then(({ default: QR }) => QR.toString(link, { ...OPTIONS, type: "svg" }))
      .then(
        (svg) => current && setCode({ link, svg }),
        () => current && setCode({ link, svg: null }), // more than a QR code can hold
      )
    return () => {
      current = false
    }
  }, [link])

  const ready = code?.link === link && code.svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(code.svg)}` : null
  const png = async () => {
    const { default: QR } = await import("qrcode")
    save(await QR.toDataURL(link, { ...OPTIONS, width: 1200 }), `${file}-qr.png`)
  }

  if (code?.link === link && !code.svg)
    return <p className="text-sm text-muted-foreground">This link is too long for a QR code. Fill in fewer answers, or share the link itself.</p>
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
      {ready ? (
        // eslint-disable-next-line @next/next/no-img-element -- generated data URL
        <img src={ready} alt="QR code that opens the form" className="size-48 shrink-0 rounded-xl border bg-white" />
      ) : (
        <Skeleton className="size-48 shrink-0 rounded-xl" />
      )}
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm text-muted-foreground">Opens the form when scanned with a phone camera. Print it at least 2 cm wide.</p>
        <Button variant="outline" size="sm" disabled={!ready} onClick={() => void png().catch(() => toast.error("The image couldn't be made. Try again."))}>
          <DownloadIcon data-icon="inline-start" /> PNG image
        </Button>
        <Button variant="outline" size="sm" disabled={!ready} onClick={() => ready && save(ready, `${file}-qr.svg`)}>
          <DownloadIcon data-icon="inline-start" /> SVG for print
        </Button>
      </div>
    </div>
  )
}
