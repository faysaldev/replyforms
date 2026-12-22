import "server-only"
import { cache } from "react"

interface Schema {
  type?: string | string[]
  $ref?: string
  properties?: Record<string, Schema>
  items?: Schema
  enum?: unknown[]
  const?: unknown
  default?: unknown
  description?: string
  format?: string
  anyOf?: Schema[]
  additionalProperties?: Schema | boolean
}
interface Operation {
  tags?: string[]
  summary: string
  description?: string
  operationId: string
  parameters?: { name: string; in: "path" | "query"; required?: boolean; schema: Schema }[]
  requestBody?: { content: { "application/json": { schema: Schema } } }
  responses: Record<string, { content?: { "application/json"?: { schema: Schema } } }>
}
export interface PublicApiDocument {
  info: { title: string; description: string; version: string }
  servers: { url: string }[]
  paths: Record<string, Record<string, Operation>>
  components: { schemas: Record<string, Schema> }
}

const SERVER_API_URL = process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:4100/api/v1"

/** The public API's own description, so the guide can't differ from what the server does. */
export const getPublicApiDocs = cache(async (): Promise<PublicApiDocument | null> => {
  try {
    const res = await fetch(`${SERVER_API_URL.replace(/\/v1\/?$/, "/public/v1")}/openapi.json`, { cache: "no-store" })
    return res.ok ? ((await res.json()) as PublicApiDocument) : null
  } catch {
    return null
  }
})

const resolve = (doc: PublicApiDocument, schema: Schema): Schema => (schema.$ref ? (doc.components.schemas[schema.$ref.split("/").at(-1)!] ?? {}) : schema)

/** An example value for a schema: names of things instead of made-up data. */
export function example(doc: PublicApiDocument, raw: Schema, name = "", depth = 0): unknown {
  const schema = resolve(doc, raw)
  if (schema.const !== undefined) return schema.const
  if (schema.enum) return schema.enum[0]
  if (schema.anyOf) return example(doc, schema.anyOf.find((s) => s.type !== "null") ?? {}, name, depth)
  const type = Array.isArray(schema.type) ? schema.type.find((t) => t !== "null") : schema.type
  if (depth > 6) return null
  switch (type) {
    case "object":
      if (schema.properties) return Object.fromEntries(Object.entries(schema.properties).map(([k, v]) => [k, example(doc, v, k, depth + 1)]))
      return {}
    case "array":
      return schema.items ? [example(doc, schema.items, name.replace(/s$/, ""), depth + 1)] : []
    case "integer":
    case "number":
      return 1
    case "boolean":
      return true
    case "string":
      if (schema.format === "date-time") return "2027-01-12T14:00:00.000Z"
      return name.toLowerCase().endsWith("url") ? "https://example.com/hook" : name ? `<${name}>` : "…"
    default:
      return null
  }
}

export interface Endpoint {
  id: string
  method: string
  path: string
  group: string
  summary: string
  description?: string
  parameters: { name: string; where: "path" | "query"; required: boolean; detail: string }[]
  body: string | null
  result: string | null
}

const detailOf = (s: Schema) =>
  [s.enum ? s.enum.join(", ") : Array.isArray(s.type) ? s.type.join(" or ") : s.type, s.default !== undefined && `default ${String(s.default)}`].filter(Boolean).join("; ")

export function endpointsOf(doc: PublicApiDocument): Endpoint[] {
  return Object.entries(doc.paths).flatMap(([path, methods]) =>
    Object.entries(methods).map(([method, op]) => {
      const success = Object.entries(op.responses).find(([status]) => status.startsWith("2"))?.[1].content?.["application/json"]?.schema
      const body = op.requestBody?.content["application/json"].schema
      return {
        id: op.operationId,
        method: method.toUpperCase(),
        path,
        group: op.tags?.[0] ?? "Other",
        summary: op.summary,
        description: op.description,
        parameters: (op.parameters ?? []).map((p) => ({ name: p.name, where: p.in, required: Boolean(p.required), detail: detailOf(p.schema) })),
        body: body ? JSON.stringify(example(doc, body), null, 2) : null,
        result: success ? JSON.stringify(example(doc, success), null, 2) : null,
      }
    }),
  )
}
