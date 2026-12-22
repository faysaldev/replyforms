"use client"

import { CheckIcon, CopyIcon, ExternalLinkIcon, TriangleAlertIcon } from "lucide-react"
import { useState } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useBuilderContext } from "../context"

function CopyField({ value, label, multiline = false }: { value: string; label: string; multiline?: boolean }) {
  const [copied, setCopied] = useState(false)
  const copy = () =>
    void navigator.clipboard.writeText(value).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  return (
    <div className="flex flex-col gap-2">
      {multiline ? (
        <pre className="max-h-48 overflow-auto rounded-lg border bg-muted/50 p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap break-all" aria-label={label}>
          {value}
        </pre>
      ) : (
        <Input readOnly value={value} aria-label={label} onFocus={(e) => e.target.select()} className="font-mono text-xs" />
      )}
      <Button variant="outline" size="sm" className="self-start" onClick={copy}>
        {copied ? <CheckIcon data-icon="inline-start" /> : <CopyIcon data-icon="inline-start" />}
        {copied ? "Copied" : `Copy ${label.toLowerCase()}`}
      </Button>
    </div>
  )
}

/** Link, inline embed, popup embed and raw iframe snippets for the live form. */
export function ShareDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { form } = useBuilderContext()
  const origin = typeof window === "undefined" ? "" : window.location.origin
  const link = `${origin}/f/${form.slug}`
  const live = form.status === "PUBLISHED"
  const hidden = Object.values(form.schema.fields).filter((f) => f.type === "hidden" && f.label)
  const exampleLink = hidden.length ? `${link}?${hidden.map((f) => `${f.label}=…`).join("&")}` : null

  const inline = `<div data-replyforms="${form.slug}" data-title="${form.title.replace(/"/g, "&quot;")}"></div>\n<script async src="${origin}/embed.js"></script>`
  const popup = `<button data-replyforms-popup="${form.slug}">Open form</button>\n<script async src="${origin}/embed.js"></script>`
  const iframe = `<iframe src="${origin}/embed/${form.slug}" title="${form.title.replace(/"/g, "&quot;")}" style="width:100%;min-height:600px;border:0" loading="lazy"></iframe>`

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Share “{form.title}”</DialogTitle>
          <DialogDescription>Anyone with the link can respond. Embeds stay in sync with what you publish.</DialogDescription>
        </DialogHeader>
        {!live && (
          <Alert>
            <TriangleAlertIcon />
            <AlertDescription>
              {form.status === "DRAFT" ? "Publish the form first: until then the link shows “not found”." : "This form is closed: the link shows a “not accepting responses” page."}
            </AlertDescription>
          </Alert>
        )}
        <Tabs defaultValue="link">
          <TabsList>
            <TabsTrigger value="link">Link</TabsTrigger>
            <TabsTrigger value="inline">Embed</TabsTrigger>
            <TabsTrigger value="popup">Popup</TabsTrigger>
            <TabsTrigger value="iframe">iframe</TabsTrigger>
          </TabsList>
          <TabsContent value="link" className="mt-4 flex flex-col gap-4">
            <CopyField value={link} label="Link" />
            <Button variant="link" size="sm" className="self-start p-0" asChild>
              <a href={link} target="_blank" rel="noreferrer">
                Open the live form <ExternalLinkIcon />
              </a>
            </Button>
            {exampleLink && (
              <p className="text-xs text-muted-foreground">
                Hidden fields are filled from the link, e.g. <code className="break-all">{exampleLink}</code>
              </p>
            )}
          </TabsContent>
          <TabsContent value="inline" className="mt-4">
            <p className="mb-3 text-sm text-muted-foreground">Paste where the form should appear. It resizes to fit its content.</p>
            <CopyField value={inline} label="Embed code" multiline />
          </TabsContent>
          <TabsContent value="popup" className="mt-4">
            <p className="mb-3 text-sm text-muted-foreground">Any element with this attribute opens the form in a popup.</p>
            <CopyField value={popup} label="Popup code" multiline />
          </TabsContent>
          <TabsContent value="iframe" className="mt-4">
            <p className="mb-3 text-sm text-muted-foreground">For site builders that only accept an iframe (no auto-resize).</p>
            <CopyField value={iframe} label="iframe code" multiline />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
