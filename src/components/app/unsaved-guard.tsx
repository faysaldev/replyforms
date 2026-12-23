"use client"

import { useEffect, useState, type ReactNode } from "react"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { goBack, useBackGuard } from "./back-guard"

/**
 * Asks before a dialog with unsaved edits closes. Use `requestClose` wherever the dialog
 * would close, and render `prompt` next to it. Leaving the page (Back, reload, closing the
 * tab) asks too; `close` hears whether it was Back, which then goes on by itself.
 */
export function useUnsavedGuard(dirty: boolean, close: (byBack: boolean) => void): { requestClose: () => void; prompt: ReactNode } {
  const [asking, setAsking] = useState<"close" | "back" | null>(null)
  useBackGuard(dirty, () => setAsking("back"))

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = true // older browsers only listen to this
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])

  const prompt = (
    <AlertDialog open={asking !== null} onOpenChange={(open) => !open && setAsking(null)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Discard unsaved changes?</AlertDialogTitle>
          <AlertDialogDescription>The changes you made here haven&apos;t been saved.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep editing</AlertDialogCancel>
          <Button
            variant="destructive"
            onClick={() => {
              const byBack = asking === "back"
              setAsking(null)
              close(byBack)
              if (byBack) goBack()
            }}
          >
            Discard changes
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
  return { requestClose: () => (dirty ? setAsking("close") : close(false)), prompt }
}
