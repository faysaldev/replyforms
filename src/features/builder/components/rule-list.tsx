"use client"

import { TriangleAlertIcon } from "lucide-react"
import { useEffect, useMemo } from "react"
import { ruleFieldIds, ruleSentence } from "@/features/logic/sentence"
import { logicIssues } from "@/features/logic/validate"
import { useBuilder, useBuilderStoreApi } from "../store"

/** Logic rules in plain words. Pointing at one outlines its questions on the canvas; clicking opens the editor. */
export function RuleList({ onOpen }: { onOpen: () => void }) {
  const store = useBuilderStoreApi()
  const def = useBuilder((s) => s.def)
  const issues = useMemo(() => logicIssues(def), [def])
  const highlight = (ids: string[]) => store.getState().highlight(ids)
  useEffect(() => () => store.getState().highlight([]), [store])
  if (!def.logic?.length) return null

  return (
    <section aria-labelledby="outline-logic" className="mt-3 border-t pt-3">
      <h2 id="outline-logic" className="px-2.5 pb-1 text-xs font-medium text-muted-foreground">
        Logic
      </h2>
      <ul>
        {def.logic.map((rule) => (
          <li key={rule.id}>
            <button
              type="button"
              onClick={onOpen}
              onMouseEnter={() => highlight(ruleFieldIds(rule))}
              onMouseLeave={() => highlight([])}
              onFocus={() => highlight(ruleFieldIds(rule))}
              onBlur={() => highlight([])}
              className="flex w-full items-start gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
            >
              <span className="min-w-0 flex-1 break-words">{ruleSentence(def, rule)}</span>
              {issues[rule.id] && <TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-amber-600" aria-label="Needs attention" />}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
