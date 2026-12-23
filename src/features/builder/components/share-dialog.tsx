"use client"

import { CheckIcon, CopyIcon, ExternalLinkIcon, FlaskConicalIcon, TriangleAlertIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { isReady, useDomains } from "@/features/domains/api"
import { useTestLink } from "@/features/forms/api"
import type { FormDefinition } from "@/features/forms/types"
import { LANGUAGE_NAMES } from "@/features/i18n/languages"
import { errorMessage } from "@/lib/api/errors"
import { useBuilderContext } from "../context"
import { fieldTitle } from "../fields/registry"
import { embedCode, linkFields, prefilledLink, type EmbedKind, type EmbedSide } from "../lib/share"
import { useBuilder } from "../store"
import { QrCode } from "./qr-code"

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

const EMBEDS: { value: EmbedKind; label: string; help: string }[] = [
  { value: "inline", label: "In the page", help: "Paste where the form should appear. It resizes to fit its content." },
  { value: "popup", label: "Popup", help: "A button that opens the form in the middle of the page. Any element can carry the attribute." },
  { value: "panel", label: "Slide-in panel", help: "A button that slides the form in from the side." },
  { value: "tab", label: "Side tab", help: "A tab that stays at the edge of the window and opens the form as a panel." },
  { value: "page", label: "Full page", help: "The form fills the whole window. Use it on an otherwise empty page." },
  { value: "iframe", label: "iframe only", help: "For site builders that don't allow scripts. It doesn't resize by itself." },
]

function EmbedPicker({ slug, title, origin }: { slug: string; title: string; origin: string }) {
  const [kind, setKind] = useState<EmbedKind>("inline")
  const [side, setSide] = useState<EmbedSide>("right")
  const [labels, setLabels] = useState({ popup: "Open form", panel: "Open form", tab: "Feedback" })
  const embed = EMBEDS.find((e) => e.value === kind)!
  const labelled = kind === "popup" || kind === "panel" || kind === "tab" ? kind : null
  return (
    <div className="flex flex-col gap-4">
      <RadioGroup value={kind} onValueChange={(v) => setKind(v as EmbedKind)} className="grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label="How to show the form">
        {EMBEDS.map((e) => (
          <Label key={e.value} className="rounded-lg border px-3 py-2 font-normal has-data-[state=checked]:border-primary has-data-[state=checked]:bg-primary/5">
            <RadioGroupItem value={e.value} /> {e.label}
          </Label>
        ))}
      </RadioGroup>
      <p className="text-sm text-muted-foreground">{embed.help}</p>
      {labelled && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="embed-label">Button text</Label>
            <Input id="embed-label" maxLength={60} value={labels[labelled]} onChange={(e) => setLabels({ ...labels, [labelled]: e.target.value })} />
          </div>
          {labelled !== "popup" && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="embed-side">Side</Label>
              <Select value={side} onValueChange={(v) => setSide(v as EmbedSide)}>
                <SelectTrigger id="embed-side" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="right">Right</SelectItem>
                  <SelectItem value="left">Left</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      )}
      <CopyField value={embedCode(kind, { origin, slug, title, side, label: labelled ? labels[labelled] : "" })} label="Embed code" multiline />
    </div>
  )
}

const ANY = "any"

/** Fills in answers and shows the link that carries them. */
function PrefilledLink({ link, def, name, live }: { link: string; def: FormDefinition; name: string; live: boolean }) {
  const [values, setValues] = useState<Record<string, string>>({})
  const [language, setLanguage] = useState(ANY)
  const fields = linkFields(def)
  const offered = [def.languages.default, ...def.languages.others]
  const set = (id: string, value: string) => setValues((v) => ({ ...v, [id]: value }))
  const filled = prefilledLink(link, def, values, language === ANY ? undefined : language)
  if (fields.length === 0 && offered.length === 1) {
    return <p className="text-sm text-muted-foreground">This form has no questions that can be filled in from the link yet. Text, number, date, choice and rating questions can.</p>
  }
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">Fill in what you already know. The answers travel in the link, so don&apos;t put anything secret in it.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {offered.length > 1 && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="link-language">Language</Label>
            <Select value={language} onValueChange={setLanguage}>
              <SelectTrigger id="link-language" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ANY}>The respondent&apos;s own</SelectItem>
                {offered.map((l) => (
                  <SelectItem key={l} value={l}>
                    {LANGUAGE_NAMES[l].english}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        {fields.map((f) => {
          const one = f.type === "single_choice" || f.type === "dropdown"
          return (
            <div key={f.id} className="flex min-w-0 flex-col gap-1.5">
              <Label htmlFor={`link-${f.id}`} className="truncate">
                {f.type === "hidden" ? `${f.label} (hidden)` : fieldTitle(f, def)}
              </Label>
              {one ? (
                <Select value={values[f.id] || ANY} onValueChange={(v) => set(f.id, v === ANY ? "" : v)}>
                  <SelectTrigger id={`link-${f.id}`} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ANY}>Not filled in</SelectItem>
                    {f.options?.map((o) => (
                      <SelectItem key={o.id} value={o.id}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  id={`link-${f.id}`}
                  value={values[f.id] ?? ""}
                  onChange={(e) => set(f.id, e.target.value)}
                  placeholder={f.options ? "Separate choices with commas" : undefined}
                />
              )}
            </div>
          )
        })}
      </div>
      <CopyField value={filled} label="Prefilled link" multiline />
      {live && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Button variant="outline" size="sm" asChild>
            <a href={filled} target="_blank" rel="noreferrer">
              <ExternalLinkIcon data-icon="inline-start" /> Open it
            </a>
          </Button>
          <p className="text-sm text-muted-foreground">This is the live form: what you submit counts as a response. To try it without that, use “Send a test response” under Link.</p>
        </div>
      )}
      <section aria-label="QR code of the prefilled link" className="border-t pt-4">
        <QrCode link={filled} name={`${name} prefilled`} />
      </section>
    </div>
  )
}

/** Opens the live form so that what is sent is marked as a test. */
function TestResponse({ formId }: { formId: string }) {
  const link = useTestLink(formId)
  const open = () => {
    // Opened by the click itself, or the browser would block it.
    const tab = window.open("", "_blank")
    link.mutate(undefined, {
      onSuccess: (url) => {
        if (tab) tab.location.href = url
        else window.location.assign(url)
      },
      onError: (e) => {
        tab?.close()
        toast.error(errorMessage(e))
      },
    })
  }
  return (
    <section aria-label="Test" className="flex flex-col gap-2 border-t pt-4">
      <p className="text-sm font-medium">Try it before you share it</p>
      <p className="text-sm text-muted-foreground">
        Fill in the live form without leaving a trace: test responses have their own tab under Responses. They aren&apos;t counted, take no place or payment, and send no emails, notifications or automations.
      </p>
      <Button variant="outline" size="sm" className="self-start" disabled={link.isPending} onClick={open}>
        <FlaskConicalIcon data-icon="inline-start" /> Send a test response
      </Button>
    </section>
  )
}

/** Link, QR code, prefilled link and embed snippets for the live form. */
export function ShareDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { form, readOnly } = useBuilderContext()
  const def = useBuilder((s) => s.def)
  const origin = typeof window === "undefined" ? "" : window.location.origin
  const standard = `${origin}/f/${form.slug}`
  const own = useDomains("FORMS").data?.flatMap((d) => (isReady(d) ? d.pages.filter((p) => p.form.id === form.id).map((p) => p.url) : [])) ?? []
  const [chosen, setChosen] = useState<string | null>(null)
  // Their own domain first: whoever set one up wants to share that.
  const link = chosen && [standard, ...own].includes(chosen) ? chosen : (own[0] ?? standard)
  const live = form.status === "PUBLISHED"

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Share “{form.title}”</DialogTitle>
          <DialogDescription>
            {form.hasPassword ? "Anyone with the link and the password can respond." : "Anyone with the link can respond."} Embeds stay in sync with what you publish.
          </DialogDescription>
        </DialogHeader>
        {!live && (
          <Alert>
            <TriangleAlertIcon />
            <AlertDescription>
              {form.status === "DRAFT" ? "Publish the form first: until then the link shows “not found”." : "This form is closed: the link shows a “not accepting responses” page."}
            </AlertDescription>
          </Alert>
        )}
        {own.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="share-address">Address for the link and the QR code</Label>
            <Select value={link} onValueChange={setChosen}>
              <SelectTrigger id="share-address" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[...own, standard].map((url) => (
                  <SelectItem key={url} value={url}>
                    {url.replace(/^https?:\/\//, "")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <Tabs defaultValue="link">
          {/* On a phone four names don't fit side by side. */}
          <TabsList className="max-sm:grid max-sm:h-auto! max-sm:w-full max-sm:grid-cols-2 max-sm:*:h-10">
            <TabsTrigger value="link">Link</TabsTrigger>
            <TabsTrigger value="qr">QR code</TabsTrigger>
            <TabsTrigger value="prefill">Prefilled link</TabsTrigger>
            <TabsTrigger value="embed">Embed</TabsTrigger>
          </TabsList>
          <TabsContent value="link" className="mt-4 flex flex-col gap-4">
            <CopyField value={link} label="Link" />
            <Button variant="link" size="sm" className="self-start p-0" asChild>
              <a href={link} target="_blank" rel="noreferrer">
                Open the live form <ExternalLinkIcon />
              </a>
            </Button>
            {live && !readOnly && <TestResponse formId={form.id} />}
          </TabsContent>
          <TabsContent value="qr" className="mt-4">
            <QrCode link={link} name={form.title} />
          </TabsContent>
          <TabsContent value="prefill" className="mt-4">
            <PrefilledLink link={link} def={def} name={form.title} live={live} />
          </TabsContent>
          <TabsContent value="embed" className="mt-4">
            <EmbedPicker slug={form.slug} title={form.title} origin={origin} />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
