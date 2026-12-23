"use client"

import { useState } from "react"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { useReportUnsaved } from "@/components/app/unsaved-changes"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { emptyDefinition } from "@/features/builder/lib/definition"
import { DEFAULT_SETTINGS, type FormDefinition, type FormSettings } from "@/features/forms/types"
import { FormPreview } from "@/features/renderer/form-preview"
import { DEFAULT_THEME } from "@/features/themes/theme"
import { ThemeControls, useWrongColours } from "@/features/themes/theme-controls"
import { errorMessage } from "@/lib/api/errors"
import { useUpdateBrandKit, type BrandKit } from "../../api"
import { useWorkspace } from "../../context"

const NEW_KIT: BrandKit = { ...DEFAULT_THEME, logoFileId: null, hideBranding: false }

/** Something to look at while choosing colours. */
const SAMPLE: { form: { title: string; description: string; settings: FormSettings }; definition: FormDefinition } = {
  form: {
    title: "Sample form",
    description: "This is how your forms look with the brand kit.",
    settings: DEFAULT_SETTINGS,
  },
  definition: {
    ...emptyDefinition("page1"),
    pages: [{ id: "page1", fieldIds: ["name1", "choice", "rating"] }],
    fields: {
      name1: { id: "name1", type: "short_text", label: "Your name", placeholder: "Ann Example" },
      choice: {
        id: "choice",
        type: "single_choice",
        label: "How did you hear about us?",
        options: [
          { id: "opt1", label: "A friend" },
          { id: "opt2", label: "Online" },
        ],
      },
      rating: { id: "rating", type: "rating", label: "How was your visit?" },
    },
  },
}

/** Brand kit: one look for all the workspace's forms. */
export function BrandSettings() {
  const { workspace, can } = useWorkspace()
  const save = useUpdateBrandKit(workspace.id)
  const editable = can("ADMIN")
  const saved = workspace.brandKit
  const [draft, setDraft] = useState<BrandKit>(saved ?? NEW_KIT)
  const [applyToAll, setApplyToAll] = useState(false)
  const edited = JSON.stringify(draft) !== JSON.stringify(saved ?? NEW_KIT)
  const dirty = !saved || edited
  const colours = useWrongColours()
  useReportUnsaved(editable && (edited || colours.wrong))

  const submit = (brandKit: BrandKit | null, message: string) =>
    save.mutate(
      { brandKit, applyToAll: brandKit ? applyToAll : undefined },
      {
        onSuccess: ({ workspace: updated }) => {
          setDraft(updated.brandKit ?? NEW_KIT)
          setApplyToAll(false)
          toast.success(message)
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    )

  return (
    <Card>
      <CardHeader>
        <CardTitle>Brand kit</CardTitle>
        <CardDescription>
          {editable
            ? "Colours, font and logo for all your forms. New forms use it from the start; change it here and every form that uses it changes too."
            : "Only admins and owners can change the brand kit."}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 py-2 md:grid-cols-[280px_1fr]">
        <fieldset disabled={!editable} className="flex min-w-0 flex-col gap-5">
          <ThemeControls value={draft} onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))} workspaceId={workspace.id} onWrong={colours.onWrong} />
        </fieldset>
        <div className="overflow-hidden rounded-xl border" aria-label="Preview">
          <FormPreview form={SAMPLE.form} definition={SAMPLE.definition} theme={{ ...draft, useBrandKit: true, layout: "classic", customCss: "" }} className="min-h-full" />
        </div>
      </CardContent>
      {editable && (
        <CardFooter className="flex-wrap justify-between gap-3">
          <Label className="font-normal">
            <Checkbox checked={applyToAll} onCheckedChange={(v) => setApplyToAll(v === true)} />
            Also switch all existing forms to it
          </Label>
          <div className="flex items-center gap-2">
            {colours.wrong && <p className="text-xs text-destructive">Correct the colour first.</p>}
            {saved && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost" disabled={save.isPending}>
                    Remove
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Remove the brand kit?</AlertDialogTitle>
                    <AlertDialogDescription>Forms that use it go back to their own colours, font and logo. This changes live forms right away.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={() => submit(null, "Brand kit removed")}>Remove</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
            <Button disabled={(!dirty && !applyToAll) || save.isPending || colours.wrong} onClick={() => submit(draft, applyToAll ? "Brand kit saved and used by all forms" : "Brand kit saved")}>
              {save.isPending && <Spinner data-icon="inline-start" />}
              Save brand kit
            </Button>
          </div>
        </CardFooter>
      )}
    </Card>
  )
}
