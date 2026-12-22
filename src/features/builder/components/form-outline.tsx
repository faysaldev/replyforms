"use client"

import { CircleAlertIcon } from "lucide-react"
import { scrollToElement } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { FIELD_REGISTRY, fieldTitle } from "../fields/registry"
import { useBuilder } from "../store"
import { RuleList } from "./rule-list"

/** "My Form" tab: every page and field in order; click to jump to it. */
export function FormOutline({ onPick, onLogic }: { onPick?: () => void; onLogic: () => void }) {
  const def = useBuilder((s) => s.def)
  const selectedId = useBuilder((s) => s.selectedId)
  const issues = useBuilder((s) => s.issues)
  const select = useBuilder((s) => s.select)

  const pick = (id: string) => {
    select(id)
    scrollToElement(`field-${id}`)
    onPick?.()
  }

  if (Object.keys(def.fields).length === 0) {
    return <p className="px-2.5 py-8 text-center text-sm text-muted-foreground">Your form is empty. Add fields from the Elements tab.</p>
  }

  return (
    <>
      <nav aria-label="Form outline" className="flex flex-col gap-3">
        {def.pages.map((page, p) => (
          <div key={page.id}>
            <p className="flex justify-between px-2.5 pb-1 text-xs font-medium text-muted-foreground">
              <span className="truncate">{page.title || `Page ${p + 1}`}</span>
              <span className="font-normal tabular-nums">
                {page.fieldIds.length} {page.fieldIds.length === 1 ? "field" : "fields"}
              </span>
            </p>
            <ol>
              {page.fieldIds.map((id, i) => {
                const field = def.fields[id]
                if (!field) return null
                const Icon = FIELD_REGISTRY[field.type].icon
                return (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => pick(id)}
                      aria-current={selectedId === id || undefined}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-sm hover:bg-muted",
                        selectedId === id && "bg-muted font-medium",
                      )}
                    >
                      <span className="w-4 text-right text-xs text-muted-foreground tabular-nums">{i + 1}</span>
                      <Icon className="size-4 shrink-0 text-muted-foreground" />
                      <span className="flex-1 truncate">{fieldTitle(field, def)}</span>
                      {issues[id] && <CircleAlertIcon className="size-4 text-destructive" aria-label="Has problems" />}
                    </button>
                  </li>
                )
              })}
              {page.fieldIds.length === 0 && <li className="px-2.5 py-1 text-xs text-muted-foreground italic">Empty page</li>}
            </ol>
          </div>
        ))}
      </nav>
      <RuleList onOpen={onLogic} />
    </>
  )
}
