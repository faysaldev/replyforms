"use client"

import { useState } from "react"
import { useForm } from "react-hook-form"
import { SubmitButton } from "@/components/app/submit-button"
import { TextField } from "@/components/app/text-field"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { FieldGroup } from "@/components/ui/field"
import { handleFormError } from "@/lib/forms"
import { useSaveFolder, type Folder } from "../api"

function FolderForm({ folder, onSaved }: { folder: Folder | null; onSaved: (id: string) => void }) {
  const save = useSaveFolder()
  const form = useForm({ defaultValues: { name: folder?.name ?? "" } })
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.stopPropagation() // it can open on top of another form
        void form.handleSubmit(({ name }) => save.mutate({ id: folder?.id, name }, { onSuccess: onSaved, onError: (err) => handleFormError(err, form.setError, ["name"]) }))(e)
      }}
    >
      <FieldGroup>
        <TextField control={form.control} name="name" label="Name" maxLength={80} autoFocus autoComplete="off" />
        <SubmitButton pending={save.isPending}>{folder ? "Rename" : "Create folder"}</SubmitButton>
      </FieldGroup>
    </form>
  )
}

/** `editing`: a folder to rename, or "new". */
export function FolderDialog({ editing, onClose, onSaved }: { editing: Folder | "new" | null; onClose: () => void; onSaved?: (id: string) => void }) {
  const [shown, setShown] = useState(editing) // keeps its text while it fades out
  if (editing && editing !== shown) setShown(editing)
  return (
    <Dialog open={editing !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{shown === "new" ? "New folder" : "Rename folder"}</DialogTitle>
          <DialogDescription>Everyone in the workspace sees the same folders.</DialogDescription>
        </DialogHeader>
        {shown && (
          <FolderForm
            folder={shown === "new" ? null : shown}
            onSaved={(id) => {
              onClose()
              onSaved?.(id)
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
