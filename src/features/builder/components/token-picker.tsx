"use client"

import { LockIcon, SearchIcon } from "lucide-react"
import { useState } from "react"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import type { FormDefinition } from "@/features/forms/types"
import { FIELD_REGISTRY, fieldTitle } from "../fields/registry"
import { orderedFields } from "../lib/definition"

const SEARCH_FROM = 9

export interface Token {
  id: string
  label: string
  /** Why this answer can't be used in an email; null when it can. */
  blocked: string | null
}

/** Every question whose answer could go into an email, in form order. */
export function emailTokens(def: FormDefinition): Token[] {
  return orderedFields(def)
    .filter((f) => FIELD_REGISTRY[f.type].input)
    .map((f) => ({
      id: f.id,
      label: fieldTitle(f, def),
      blocked: f.sensitive ? "Sensitive answers are never put in emails" : f.type === "file_upload" || f.type === "signature" ? "Files and signatures can't be put in the message" : null,
    }))
}

/** Chips that insert an answer into the confirmation email. */
export function TokenPicker({ def, onInsert }: { def: FormDefinition; onInsert: (token: string) => void }) {
  const [query, setQuery] = useState("")
  const tokens = emailTokens(def)
  const q = query.trim().toLowerCase()
  const shown = tokens.filter((t) => t.label.toLowerCase().includes(q))
  const chip = "inline-flex max-w-48 items-center gap-1 rounded-full border px-2 py-0.5 text-xs"

  return (
    <div className="flex flex-col gap-2">
      {tokens.length >= SEARCH_FROM && (
        <InputGroup className="h-8">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
            placeholder={`Search ${tokens.length} questions`}
            aria-label="Search questions to insert"
          />
        </InputGroup>
      )}
      <div role="group" aria-label="Insert an answer" className="flex max-h-32 flex-wrap gap-1 overflow-y-auto">
        {"form title".includes(q) && (
          <button type="button" className={`${chip} hover:bg-muted`} onClick={() => onInsert("form")}>
            Form title
          </button>
        )}
        {shown.map((t) =>
          t.blocked ? (
            <span key={t.id} className={`${chip} cursor-not-allowed text-muted-foreground opacity-60`} title={t.blocked}>
              <LockIcon className="size-3 shrink-0" aria-hidden />
              <span className="truncate">{t.label}</span>
              <span className="sr-only">({t.blocked})</span>
            </span>
          ) : (
            <button key={t.id} type="button" className={`${chip} hover:bg-muted`} onClick={() => onInsert(t.id)}>
              <span className="truncate">{t.label}</span>
            </button>
          ),
        )}
        {shown.length === 0 && !"form title".includes(q) && <p className="text-xs text-muted-foreground">No questions match “{query}”.</p>}
      </div>
      {tokens.some((t) => t.blocked) && <p className="text-xs text-muted-foreground">Greyed-out questions are sensitive, or ask for files or signatures, so they can&apos;t go in an email.</p>}
    </div>
  )
}
