"use client"

import { FolderInputIcon, FolderPlusIcon } from "lucide-react"
import { toast } from "sonner"
import {
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu"
import { errorMessage } from "@/lib/api/errors"
import { useFolders, useMoveForm } from "../api"
import { NO_FOLDER } from "./folder-bar"

/** Part of a form's "⋯" menu. */
export function MoveToFolder({ formId, folderId, onNew }: { formId: string; folderId: string | null; onNew: () => void }) {
  const folders = useFolders().data ?? []
  const move = useMoveForm(formId)
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <FolderInputIcon /> Move to folder
      </DropdownMenuSubTrigger>
      <DropdownMenuPortal>
        <DropdownMenuSubContent className="max-h-80 max-w-64 overflow-y-auto">
          {folders.length > 0 && (
            <>
              <DropdownMenuRadioGroup
                value={folderId ?? NO_FOLDER}
                onValueChange={(v) => move.mutate(v === NO_FOLDER ? null : v, { onSuccess: () => toast.success("Form moved"), onError: (e) => toast.error(errorMessage(e)) })}
              >
                <DropdownMenuRadioItem value={NO_FOLDER}>No folder</DropdownMenuRadioItem>
                {folders.map((f) => (
                  <DropdownMenuRadioItem key={f.id} value={f.id}>
                    <span className="truncate">{f.name}</span>
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuItem onSelect={onNew}>
            <FolderPlusIcon /> New folder
          </DropdownMenuItem>
        </DropdownMenuSubContent>
      </DropdownMenuPortal>
    </DropdownMenuSub>
  )
}
