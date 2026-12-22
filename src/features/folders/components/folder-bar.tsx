"use client"

import { FolderIcon, FolderOpenIcon, FolderPlusIcon, PencilIcon, Trash2Icon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/app/confirm-dialog"
import { Button } from "@/components/ui/button"
import { useWorkspace } from "@/features/workspaces/context"
import { errorMessage } from "@/lib/api/errors"
import { cn } from "@/lib/utils"
import { useDeleteFolder, useFolders, type Folder } from "../api"
import { FolderDialog } from "./folder-dialog"

export const NO_FOLDER = "none"

/** Folders above the list of forms. `value`: a folder's id, "none", or undefined for every form. */
export function FolderBar({ value, onChange }: { value: string | undefined; onChange: (value: string | null) => void }) {
  const { can } = useWorkspace()
  const folders = useFolders().data ?? []
  const remove = useDeleteFolder()
  const [editing, setEditing] = useState<Folder | "new" | null>(null)
  const [confirming, setConfirming] = useState(false)
  const current = folders.find((f) => f.id === value)
  const [last, setLast] = useState<Folder>() // keeps the name while the dialog fades out
  if (folders.length === 0 && !can("EDITOR")) return null

  const choices = folders.length ? [{ id: undefined, name: "All forms" }, ...folders, { id: NO_FOLDER, name: "No folder" }] : []
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {choices.length > 0 && (
        <div role="group" aria-label="Folders" className="flex flex-wrap gap-1.5">
          {choices.map((f) => {
            const active = value === f.id
            const Icon = active ? FolderOpenIcon : FolderIcon
            return (
              <button
                key={f.id ?? "all"}
                type="button"
                aria-pressed={active}
                onClick={() => onChange(f.id ?? null)}
                className={cn(
                  "inline-flex h-8 max-w-56 items-center gap-1.5 rounded-lg border px-2.5 text-sm transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
                  active && "border-primary/40 bg-primary/5 font-medium",
                )}
              >
                {f.id && f.id !== NO_FOLDER && <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
                <span className="truncate">{f.name}</span>
                {"formCount" in f && <span className="text-xs text-muted-foreground tabular-nums">{f.formCount}</span>}
              </button>
            )
          })}
        </div>
      )}
      {can("EDITOR") && (
        <>
          {current && (
            <>
              <Button variant="ghost" size="icon-sm" aria-label={`Rename ${current.name}`} onClick={() => setEditing(current)}>
                <PencilIcon />
              </Button>
              <Button variant="ghost" size="icon-sm" aria-label={`Delete ${current.name}`} onClick={() => (setLast(current), setConfirming(true))}>
                <Trash2Icon />
              </Button>
            </>
          )}
          <Button variant="ghost" size="sm" onClick={() => setEditing("new")}>
            <FolderPlusIcon data-icon="inline-start" /> New folder
          </Button>
        </>
      )}
      <FolderDialog editing={editing} onClose={() => setEditing(null)} onSaved={editing === "new" ? onChange : undefined} />
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Delete the folder “${last?.name}”?`}
        description="Only the folder goes. Its forms stay, without a folder."
        action="Delete folder"
        pending={remove.isPending}
        onConfirm={() =>
          last &&
          remove.mutate(last.id, {
            onSuccess: () => {
              setConfirming(false)
              onChange(null)
            },
            onError: (e) => toast.error(errorMessage(e)),
          })
        }
      />
    </div>
  )
}
