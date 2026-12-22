"use client"

import { Trash2Icon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { SubmitButton } from "@/components/app/submit-button"
import { UserAvatar } from "@/components/app/user-avatar"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { useWorkspace } from "@/features/workspaces/context"
import { errorMessage } from "@/lib/api/errors"
import { formatRelative } from "@/lib/format"
import { useAddNote, useDeleteNote, useNotes } from "../review"
import { personName } from "./assignee"

/** Notes for the team. Respondents never see them. */
export function ResponseNotes({ formId, submissionId }: { formId: string; submissionId: string }) {
  const { user, can } = useWorkspace()
  const notes = useNotes(submissionId)
  const add = useAddNote(formId, submissionId)
  const remove = useDeleteNote(formId, submissionId)
  const [text, setText] = useState("")
  const save = () => text.trim() && !add.isPending && add.mutate(text.trim(), { onSuccess: () => setText(""), onError: (e) => toast.error(errorMessage(e)) })

  return (
    <section aria-labelledby="notes-title" className="flex flex-col gap-3">
      <h3 id="notes-title" className="text-sm font-semibold">
        Notes
      </h3>
      {notes.isPending ? (
        <Skeleton className="h-10" />
      ) : notes.isError ? (
        <p className="text-sm text-destructive">{errorMessage(notes.error)}</p>
      ) : notes.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">No notes yet. Only your team sees them.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {notes.data.map((n) => (
            <li key={n.id} className="group flex gap-2.5">
              <UserAvatar user={n.author ?? { name: "Former member", email: "?", avatarUrl: null }} className="size-6 rounded-full text-[10px]" />
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">{n.author ? personName(n.author) : "Former member"}</span> · {formatRelative(n.createdAt)}
                </p>
                <p className="text-sm break-words whitespace-pre-line">{n.body}</p>
              </div>
              {(n.author?.id === user.id || can("ADMIN")) && can("REVIEWER") && (
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Delete note"
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(n.id, { onError: (e) => toast.error(errorMessage(e)) })}
                >
                  <Trash2Icon />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {can("REVIEWER") && (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <Textarea
            rows={2}
            maxLength={5000}
            aria-label="Write a note"
            placeholder="Write a note for your team"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault()
                save()
              }
            }}
          />
          {text.trim() && (
            <SubmitButton size="sm" className="self-end" pending={add.isPending}>
              Add note
            </SubmitButton>
          )}
        </form>
      )}
    </section>
  )
}
