"use client"

import { CloudOffIcon, DownloadIcon } from "lucide-react"
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { fill, preloadLanguages, useI18n } from "@/features/i18n/context"
import { cn } from "@/lib/utils"
import type { PublicForm } from "@/lib/api/server"
import { forget, forgetOldFiles, retryRefused, sendWaiting, waitingFor, type Waiting } from "../offline"

const subscribe = (changed: () => void) => {
  window.addEventListener("online", changed)
  window.addEventListener("offline", changed)
  return () => {
    window.removeEventListener("online", changed)
    window.removeEventListener("offline", changed)
  }
}
const useOnline = () =>
  useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  )

const WORKER = "/form-sw.js"
const scope = () => window.location.origin + window.location.pathname

/** Asks the worker to store this page with its scripts, fonts, pictures and languages. */
async function keepPage(form: PublicForm): Promise<boolean> {
  await navigator.serviceWorker.register(WORKER, { scope: window.location.pathname })
  const worker = await navigator.serviceWorker.ready
  await preloadLanguages([form.schema.languages.default, ...form.schema.languages.others])
  const urls = performance
    .getEntriesByType("resource")
    .filter((e) => ["script", "link", "css", "img"].includes((e as PerformanceResourceTiming).initiatorType) && /^https?:/.test(e.name) && !e.name.includes("_rsc="))
    .map((e) => e.name)
  const channel = new MessageChannel()
  const stored = new Promise<boolean>((resolve) => {
    channel.port1.onmessage = (e) => resolve(e.data === true)
  })
  worker.active?.postMessage({ type: "keep", urls }, [channel.port2])
  return stored
}

/** The owner turned it off: the page must not come from this device any more. */
async function dropPage() {
  const registration = await navigator.serviceWorker.getRegistration()
  if (registration?.scope !== scope() || !registration.active?.scriptURL.endsWith(WORKER)) return
  await registration.unregister()
  await caches.delete(`form:${window.location.pathname}`)
}

interface InstallEvent extends Event {
  prompt: () => Promise<unknown>
}

/** One line per response on this device. Only when it was filled in: others may use this device too. */
function Responses({ items, sending }: { items: Waiting[]; sending: string | null }) {
  const { language, m } = useI18n()
  const when = new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" })
  return (
    <ul className="flex w-full flex-col divide-y">
      {items.map((i) => (
        <li key={i.id} className="flex items-center justify-between gap-3 py-1.5">
          <span>{i.body.offline ? fill(m.filledIn, { when: when.format(i.body.offline.filledAt) }) : null}</span>
          <span className={cn("flex shrink-0 items-center gap-1.5", i.refused ? "text-destructive" : "text-muted-foreground")}>
            {sending === i.id && <Spinner className="size-3" />}
            {i.refused ? m.notSent : sending === i.id ? m.isSending : m.isWaiting}
          </span>
        </li>
      ))}
    </ul>
  )
}

/**
 * Above the form: whether there is internet, what waits on this device, and what couldn't be
 * sent. `round` changes when a response was added.
 */
export function OfflineStatus({ form, accessToken, embedded, round }: { form: PublicForm; accessToken?: string; embedded: boolean; round: number }) {
  const { m } = useI18n()
  const online = useOnline()
  const enabled = form.settings.offline
  const [items, setItems] = useState<Waiting[]>([])
  const [busy, setBusy] = useState(false)
  const [sending, setSending] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [ready, setReady] = useState(false)
  const [asking, setAsking] = useState(false)
  const [install, setInstall] = useState<InstallEvent | null>(null)
  /** Goes up when it is time to try sending again. */
  const [attempt, setTry] = useState(0)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const refresh = useCallback(() => waitingFor(form.slug).then(setItems, () => undefined), [form.slug])
  const send = useCallback(async () => {
    clearTimeout(timer.current)
    await refresh()
    const before = (await waitingFor(form.slug).catch(() => [])).length
    if (before) setSent(false)
    if (!navigator.onLine) return
    setBusy(true)
    const again = await sendWaiting((id) => {
      setSending(id)
      void refresh() // the ones before it are gone
    }).catch(() => null)
    setSending(null)
    await refresh()
    if (before && (await waitingFor(form.slug).catch(() => [])).length === 0) setSent(true)
    setBusy(false)
    clearTimeout(timer.current)
    if (again !== null) timer.current = setTimeout(() => setTry((t) => t + 1), again)
  }, [refresh, form.slug])

  // On opening, when the connection comes back, and after each response.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the waiting responses live in the browser's database
    void send()
    return () => clearTimeout(timer.current)
  }, [send, online, round, attempt])

  useEffect(() => {
    void forgetOldFiles().catch(() => undefined)
  }, [])

  useEffect(() => {
    if (embedded || !("serviceWorker" in navigator)) return
    let current = true
    if (!enabled) void dropPage().catch(() => undefined)
    else if (navigator.onLine)
      void keepPage(form).then(
        (ok) => current && setReady(ok),
        () => undefined,
      )
    return () => {
      current = false
    }
  }, [enabled, embedded, form])

  useEffect(() => {
    if (!enabled || embedded) return
    const offer = (e: Event) => {
      e.preventDefault()
      setInstall(e as InstallEvent)
    }
    window.addEventListener("beforeinstallprompt", offer)
    return () => window.removeEventListener("beforeinstallprompt", offer)
  }, [enabled, embedded])

  const waiting = items.filter((i) => !i.refused)
  const refused = items.filter((i) => i.refused)
  if (!enabled && items.length === 0 && !sent) return null
  if (online && !items.length && !sent && !ready && !install) return null

  return (
    <div className="mb-6 flex flex-col gap-2 text-sm" role="status">
      {!online && (
        <p className="flex items-start gap-2 rounded-lg bg-muted px-3 py-2 text-foreground">
          <CloudOffIcon className="mt-0.5 size-4 shrink-0" aria-hidden /> {m.offlineNow}
        </p>
      )}
      {sent && <p className="rounded-lg bg-muted px-3 py-2 text-foreground">{m.allSent}</p>}
      {waiting.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-muted px-3 py-2 text-foreground">
          <p className="flex-1 font-medium">{fill(m.waiting, { n: waiting.length })}</p>
          {online && (
            <Button type="button" size="sm" disabled={busy} onClick={() => void send()}>
              {busy && <Spinner data-icon="inline-start" />} {m.sendNow}
            </Button>
          )}
          <Responses items={waiting} sending={sending} />
        </div>
      )}
      {refused.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-destructive/40 px-3 py-2">
          <p className="min-w-48 flex-1">{asking ? m.deleteSaved : fill(m.refused, { n: refused.length })}</p>
          {asking ? (
            <span className="flex gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setAsking(false)}>
                {m.keepSaved}
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() =>
                  void Promise.all(refused.map(forget))
                    .then(refresh)
                    .then(() => setAsking(false))
                }
              >
                {m.yesDelete}
              </Button>
            </span>
          ) : (
            <span className="flex gap-2">
              <Button type="button" variant="outline" size="sm" disabled={busy || !online} onClick={() => void retryRefused(form.slug, accessToken).then(send)}>
                {m.tryAgain}
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setAsking(true)}>
                {m.yesDelete}
              </Button>
            </span>
          )}
          <Responses items={refused} sending={null} />
        </div>
      )}
      {online && (ready || install) && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
          {ready && m.offlineReady}
          {install && (
            <Button type="button" variant="outline" size="sm" onClick={() => void install.prompt().finally(() => setInstall(null))}>
              <DownloadIcon data-icon="inline-start" /> {m.installApp}
            </Button>
          )}
        </p>
      )}
    </div>
  )
}
