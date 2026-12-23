"use client"

import { WorkflowIcon } from "lucide-react"
import { useMemo } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { logicIssues } from "@/features/logic/validate"
import { scrollToElement } from "@/lib/motion"
import { useBuilder, useBuilderStoreApi } from "../store"
import { CalculationsPanel } from "./logic-calculations-panel"
import { EndingsPanel } from "./logic-endings-panel"
import { QuizPanel } from "./logic-quiz-panel"
import { RulesPanel } from "./logic-rules-panel"

/** Everything that reacts to answers: rules, calculations, endings and quiz marking. */
export function LogicDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const store = useBuilderStoreApi()
  const def = useBuilder((s) => s.def)
  const problems = useMemo(() => logicIssues(def), [def])
  const wrong = (items: { id: string }[]) => items.some((x) => problems[x.id])

  const tabs = [
    { id: "rules", label: "Rules", count: def.logic.length, attention: wrong(def.logic) },
    { id: "calculations", label: "Calculations", count: def.variables.length, attention: wrong([...def.variables, ...def.calculations]) },
    { id: "endings", label: "Endings", count: def.endings.length, attention: wrong(def.endings) },
    { id: "quiz", label: "Quiz", count: 0, attention: false },
  ]
  const editQuestion = (fieldId: string) => {
    onOpenChange(false)
    store.getState().select(fieldId)
    requestAnimationFrame(() => scrollToElement(`field-${fieldId}`))
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90svh] flex-col sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <WorkflowIcon className="size-5" /> Logic
          </DialogTitle>
          <DialogDescription>Make the form react to answers. Everything here works in the preview too.</DialogDescription>
        </DialogHeader>
        <Tabs defaultValue={tabs.find((t) => t.attention)?.id ?? "rules"} className="min-h-0">
          <TabsList className="w-full">
            {tabs.map((t) => (
              <TabsTrigger key={t.id} value={t.id}>
                {t.label}
                {t.count > 0 && <span className="text-xs text-muted-foreground tabular-nums">{` ${t.count}`}</span>}
                {t.attention && (
                  <span className="size-1.5 rounded-full bg-amber-500">
                    <span className="sr-only">(needs attention)</span>
                  </span>
                )}
              </TabsTrigger>
            ))}
          </TabsList>
          <div className="-mx-1 mt-3 min-h-0 overflow-y-auto px-1 pb-1">
            <TabsContent value="rules">
              <RulesPanel problems={problems} />
            </TabsContent>
            <TabsContent value="calculations">
              <CalculationsPanel problems={problems} />
            </TabsContent>
            <TabsContent value="endings">
              <EndingsPanel problems={problems} />
            </TabsContent>
            <TabsContent value="quiz">
              <QuizPanel onEditQuestion={editQuestion} />
            </TabsContent>
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
