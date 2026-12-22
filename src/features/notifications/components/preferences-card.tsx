"use client"

import { toast } from "sonner"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { errorMessage } from "@/lib/api/errors"
import { useNotificationPreferences, useSaveNotificationPreferences, type NotificationPreferences } from "../api"

const OPTIONS: { key: keyof NotificationPreferences; label: string; description: string }[] = [
  { key: "responses", label: "New responses", description: "In the bell. Several responses to one form are grouped." },
  { key: "assigned", label: "Responses assigned to me", description: "In the bell, when a teammate or an automation gives you a response." },
  { key: "notes", label: "Notes", description: "In the bell, when someone writes a note on a response you're assigned to or wrote on." },
  { key: "tasks", label: "Tasks", description: "In the bell, when someone gives you a task and when its reminder is due." },
  { key: "taskEmails", label: "Task emails", description: "The same by email." },
  { key: "approvals", label: "Approvals", description: "In the bell, when a response needs your yes or no, and how it ended. The email with the answers always comes." },
  { key: "automations", label: "Automations and integrations", description: "In the bell, when one fails or an automation is set to notify you." },
  { key: "dailySummary", label: "Daily email summary", description: "One email each morning with yesterday's responses. None on quiet days." },
]

/** Each switch saves by itself. */
export function NotificationPreferencesCard() {
  const preferences = useNotificationPreferences()
  const save = useSaveNotificationPreferences()
  const current = preferences.data

  return (
    <Card id="notifications" className="scroll-mt-6">
      <CardHeader>
        <CardTitle>Notifications</CardTitle>
        <CardDescription>What you hear about, in all your workspaces.</CardDescription>
      </CardHeader>
      <CardContent>
        {preferences.isError ? (
          <p className="text-sm text-destructive">{errorMessage(preferences.error)}</p>
        ) : !current ? (
          <Skeleton className="h-48" />
        ) : (
          <FieldGroup>
            {OPTIONS.map(({ key, label, description }) => (
              <Field key={key} orientation="horizontal" className="items-start justify-between">
                <div>
                  <FieldLabel htmlFor={`notify-${key}`}>{label}</FieldLabel>
                  <FieldDescription>{description}</FieldDescription>
                </div>
                <Switch
                  id={`notify-${key}`}
                  checked={current[key]}
                  onCheckedChange={(on) => save.mutate({ ...current, [key]: on }, { onError: (e) => toast.error(errorMessage(e)) })}
                />
              </Field>
            ))}
          </FieldGroup>
        )}
      </CardContent>
    </Card>
  )
}
