"use client"

import type { PublicForm } from "@/lib/api/server"
import { EmbedBridge, notifySubmitted } from "./embed-bridge"
import { PublicFormView } from "./public-form-view"

/** Client entry for /f and /embed (server components can't pass callbacks). */
export function LiveForm({ form, embedded = false }: { form: PublicForm; embedded?: boolean }) {
  return (
    <>
      {embedded && <EmbedBridge slug={form.slug} />}
      <PublicFormView form={form} onSubmitted={embedded ? () => notifySubmitted(form.slug) : undefined} />
    </>
  )
}
