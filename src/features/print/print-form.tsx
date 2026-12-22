"use client"

import { useParams } from "next/navigation"
import { FieldBlock, FieldControl } from "@/features/builder/fields/field-control"
import { useForm } from "@/features/forms/api"
import { plainLabel } from "@/features/logic/piping"
import { errorMessage } from "@/lib/api/errors"
import { PrintShell } from "./print-shell"

/** The current draft as a paper form ("PDF Preview" in the builder). */
export function PrintForm() {
  const { formId } = useParams<{ formId: string }>()
  const form = useForm(formId)
  const f = form.data

  return (
    <PrintShell ready={Boolean(f)} title={f?.title ?? "Form"}>
      {form.isError && <p className="text-destructive">{errorMessage(form.error)}</p>}
      {f && (
        <>
          <header className="mb-8 border-b pb-6">
            <h1 className="text-2xl font-semibold">{f.title}</h1>
            {f.description && <p className="mt-2 whitespace-pre-line text-muted-foreground">{f.description}</p>}
          </header>
          {f.schema.pages.map((page, p) => (
            <section key={page.id} className="flex flex-col gap-7 break-before-page first:break-before-auto">
              {f.schema.pages.length > 1 && <h2 className="text-sm font-medium text-muted-foreground uppercase">{page.title || `Page ${p + 1}`}</h2>}
              {page.fieldIds.map((id) => {
                const field = f.schema.fields[id]
                if (!field || field.type === "hidden") return null
                if (["heading", "text_block", "divider"].includes(field.type)) return <FieldBlock key={id} field={field} />
                return (
                  <div key={id} className="flex break-inside-avoid flex-col gap-2">
                    {field.type !== "consent" && (
                      <p className="font-medium">
                        {plainLabel(f.schema, field.label) || "Untitled question"}
                        {field.required && <span className="text-destructive"> *</span>}
                      </p>
                    )}
                    {field.description && <p className="-mt-1 text-sm text-muted-foreground">{field.description}</p>}
                    <FieldControl field={field} id={`print-${id}`} disabled />
                  </div>
                )
              })}
            </section>
          ))}
        </>
      )}
    </PrintShell>
  )
}
