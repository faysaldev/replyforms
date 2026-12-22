import type { Metadata } from "next"
import Link from "next/link"
import { Suspense, type ReactNode } from "react"
import { Logo } from "@/components/app/logo"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { endpointsOf, getPublicApiDocs, type Endpoint } from "@/lib/api/public-api-docs"

export const metadata: Metadata = {
  title: "API guide",
  description: "Read your forms and responses, change their stage and tags, and get webhooks with the ReplyForms API.",
  alternates: { canonical: "/developers" },
}

function Code({ children }: { children: string }) {
  return (
    <pre tabIndex={0} className="max-h-96 overflow-auto rounded-lg border bg-muted/50 p-3 font-mono text-xs leading-relaxed">
      <code>{children}</code>
    </pre>
  )
}

/** `code` in the API's own descriptions. */
const withCode = (text: string): ReactNode[] =>
  text.split("`").map((part, i) =>
    i % 2 ? (
      <code key={i} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.9em]">
        {part}
      </code>
    ) : (
      part
    ),
  )

function EndpointCard({ endpoint: e }: { endpoint: Endpoint }) {
  return (
    <article id={e.id} className="flex scroll-mt-6 flex-col gap-3 border-t py-6">
      <h3 className="font-semibold">{e.summary}</h3>
      <p className="flex flex-wrap items-center gap-2 font-mono text-sm">
        <Badge variant={e.method === "GET" ? "secondary" : e.method === "DELETE" ? "destructive" : "default"}>{e.method}</Badge>
        <span className="break-all">{e.path}</span>
      </p>
      {e.description && <p className="text-sm text-muted-foreground">{withCode(e.description)}</p>}
      {e.parameters.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">Parameters</caption>
            <thead className="text-left text-xs text-muted-foreground">
              <tr>
                <th className="py-1 pr-4 font-medium">Parameter</th>
                <th className="py-1 pr-4 font-medium">Where</th>
                <th className="py-1 font-medium">Value</th>
              </tr>
            </thead>
            <tbody>
              {e.parameters.map((p) => (
                <tr key={p.name} className="border-t align-top">
                  <td className="py-1.5 pr-4 font-mono text-xs">
                    {p.name}
                    {p.required && <span className="text-destructive"> *</span>}
                  </td>
                  <td className="py-1.5 pr-4 text-muted-foreground">{p.where === "path" ? "in the path" : "after the ?"}</td>
                  <td className="py-1.5 text-muted-foreground">{p.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {e.body && (
        <>
          <h4 className="text-xs font-medium text-muted-foreground">Send</h4>
          <Code>{e.body}</Code>
        </>
      )}
      {e.result && (
        <details>
          <summary className="cursor-pointer text-xs font-medium text-muted-foreground">Answer</summary>
          <div className="mt-2">
            <Code>{e.result}</Code>
          </div>
        </details>
      )}
    </article>
  )
}

async function Guide() {
  const doc = await getPublicApiDocs()
  if (!doc) return <p className="text-sm text-destructive">The API guide can&apos;t be loaded right now. Please try again in a moment.</p>
  const endpoints = endpointsOf(doc)
  const groups = [...new Set(endpoints.map((e) => e.group))]
  const base = doc.servers[0]?.url ?? ""
  return (
    <>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Start here</h2>
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          <li>In your workspace, open Settings, then API keys, and create a key. Workspace admins can do this.</li>
          <li>Send the key with every request:</li>
        </ol>
        <Code>{`curl ${base}/me \\\n  -H "Authorization: Bearer rfk_…"`}</Code>
        <p className="text-sm text-muted-foreground">{withCode(doc.info.description)}</p>
        <p className="text-sm text-muted-foreground">
          The same description for tools:{" "}
          <a href={`${base}/openapi.json`} className="underline underline-offset-4">
            openapi.json
          </a>
        </p>
      </section>
      <nav aria-label="Requests" className="flex flex-col gap-1.5 rounded-xl border p-4 text-sm">
        {endpoints.map((e) => (
          <a key={e.id} href={`#${e.id}`} className="flex gap-3 underline-offset-4 hover:underline">
            <span className="w-14 shrink-0 font-mono text-xs leading-5 text-muted-foreground">{e.method}</span>
            {e.summary}
          </a>
        ))}
      </nav>
      {groups.map((g) => (
        <section key={g} aria-label={g}>
          <h2 className="mb-3 text-lg font-semibold">{g}</h2>
          {endpoints
            .filter((e) => e.group === g)
            .map((e) => (
              <EndpointCard key={e.id} endpoint={e} />
            ))}
        </section>
      ))}
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Check that a webhook came from us</h2>
        <p className="text-sm text-muted-foreground">
          {withCode(
            "Every webhook has the header `X-ReplyForms-Signature: t=…,v1=…`. Compute the HMAC-SHA256 of `t`, a dot and the raw body with your signing secret, compare it to `v1`, and refuse requests older than 5 minutes.",
          )}
        </p>
        <Code>{`import { createHmac, timingSafeEqual } from "node:crypto"

export function isFromReplyForms(header, rawBody, secret) {
  const { t, v1 } = Object.fromEntries(header.split(",").map((part) => part.split("=")))
  const expected = createHmac("sha256", secret).update(\`\${t}.\${rawBody}\`).digest("hex")
  const fresh = Math.abs(Date.now() / 1000 - Number(t)) < 300
  return fresh && v1.length === expected.length && timingSafeEqual(Buffer.from(v1), Buffer.from(expected))
}`}</Code>
      </section>
    </>
  )
}

/** Public guide to the API, written from the server's own OpenAPI document. */
export default function DevelopersPage() {
  return (
    <div className="mx-auto flex min-h-svh max-w-3xl flex-col gap-10 px-4 py-10">
      <header className="flex flex-col gap-6">
        <Link href="/" className="inline-flex self-start" aria-label="ReplyForms home">
          <Logo />
        </Link>
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">API guide</h1>
          <p className="text-muted-foreground">Read your forms and responses from your own scripts and apps, and hear about new ones right away.</p>
        </div>
      </header>
      <main className="flex flex-col gap-10">
        <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
          <Guide />
        </Suspense>
      </main>
    </div>
  )
}
