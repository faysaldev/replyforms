"use client"

import { FileTextIcon, UploadIcon } from "lucide-react"
import { useId, useRef, useState, type ReactNode } from "react"
import { toast } from "sonner"
import { SubmitButton } from "@/components/app/submit-button"
import { useUnsavedGuard } from "@/components/app/unsaved-guard"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { TokenTextarea, textTokens } from "@/features/builder/components/token-input"
import { useForm } from "@/features/forms/api"
import type { Form } from "@/features/forms/types"
import { errorMessage } from "@/lib/api/errors"
import { MAX_PDF_MB, uploadPdfForm, usePdfFields, usePdfTemplate, useSavePdfTemplate, type PdfField, type PdfTemplate } from "../api"
import { guessMapping, sourcesFor } from "../guess"

const NONE = "none"

function Toggle({ label, description, checked, onChange }: { label: string; description: string; checked: boolean; onChange: (on: boolean) => void }) {
  const id = useId()
  return (
    <Field orientation="horizontal" className="items-start justify-between">
      <div>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <FieldDescription>{description}</FieldDescription>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </Field>
  )
}

/** Which question fills each box of the uploaded PDF. */
function Mapping({ form, fields, value, onChange }: { form: Form; fields: PdfField[]; value: Record<string, string>; onChange: (mapping: Record<string, string>) => void }) {
  const filled = fields.filter((f) => value[f.name]).length
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium">
        Boxes{" "}
        <span className="font-normal text-muted-foreground">
          ({filled} of {fields.length} filled in)
        </span>
      </p>
      <ul className="flex max-h-72 flex-col gap-2 overflow-y-auto rounded-lg border p-3">
        {fields.map((f) => (
          <li key={f.name} className="grid items-center gap-1 sm:grid-cols-2 sm:gap-3">
            <span className="text-sm break-words">
              {f.name} {f.kind === "checkbox" && <span className="text-xs text-muted-foreground">(checkbox)</span>}
            </span>
            <Select
              value={value[f.name] ?? NONE}
              onValueChange={(source) => {
                const next = { ...value }
                if (source === NONE) delete next[f.name]
                else next[f.name] = source
                onChange(next)
              }}
            >
              <SelectTrigger size="sm" className="w-full" aria-label={`Answer for ${f.name}`}>
                <SelectValue placeholder="Question was removed" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Leave empty</SelectItem>
                {sourcesFor(form.schema, f.kind).map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    <span className="truncate">{s.label}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </li>
        ))}
      </ul>
    </div>
  )
}

function OwnForm({ form, value, onChange }: { form: Form; value: PdfTemplate["fillable"]; onChange: (fillable: PdfTemplate["fillable"]) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const fields = usePdfFields(form.id, value?.fileId)

  const pick = async (file: File | undefined) => {
    if (!file) return
    if (file.size > MAX_PDF_MB * 1024 * 1024) return void toast.error(`That PDF is larger than ${MAX_PDF_MB} MB`)
    setUploading(true)
    try {
      const { fileId, fields } = await uploadPdfForm(form.id, file)
      onChange({ fileId, fileName: file.name, mapping: guessMapping(form.schema, fields), flatten: value?.flatten ?? true })
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setUploading(false)
    }
  }

  return (
    <section aria-labelledby="own-pdf" className="flex flex-col gap-3 border-t pt-5">
      <div>
        <h3 id="own-pdf" className="text-sm font-semibold">
          Your own PDF form
        </h3>
        <p className="text-sm text-muted-foreground">Upload a PDF with form fields, like an official application. Each response can then be downloaded as that PDF, filled in.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {value && (
          <span className="inline-flex min-w-0 items-center gap-1.5 text-sm">
            <FileTextIcon className="size-4 shrink-0 text-muted-foreground" /> <span className="truncate">{value.fileName}</span>
          </span>
        )}
        <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => input.current?.click()}>
          {uploading ? <Spinner data-icon="inline-start" /> : <UploadIcon data-icon="inline-start" />}
          {value ? "Replace" : "Upload a PDF"}
        </Button>
        {value && (
          <Button type="button" variant="ghost" size="sm" disabled={uploading} onClick={() => onChange(null)}>
            Remove
          </Button>
        )}
        <input
          ref={input}
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            void pick(e.target.files?.[0])
            e.target.value = ""
          }}
        />
      </div>
      {value && (
        <>
          {fields.isPending ? (
            <Skeleton className="h-32" />
          ) : fields.isError ? (
            <p className="text-sm text-destructive">{errorMessage(fields.error)}</p>
          ) : (
            <Mapping form={form} fields={fields.data} value={value.mapping} onChange={(mapping) => onChange({ ...value, mapping })} />
          )}
          <Toggle
            label="Lock the filled-in PDF"
            description="The answers can't be changed in a PDF reader."
            checked={value.flatten}
            onChange={(flatten) => onChange({ ...value, flatten })}
          />
        </>
      )}
    </section>
  )
}

function SettingsForm({ form, saved, onDirty, onSaved }: { form: Form; saved: PdfTemplate; onDirty: (dirty: boolean) => void; onSaved: () => void }) {
  const [t, setT] = useState(saved)
  const save = useSavePdfTemplate(form.id)
  const ids = { paper: useId(), title: useId(), intro: useId(), footer: useId() }
  const set = (patch: Partial<PdfTemplate>) => {
    const next = { ...t, ...patch }
    setT(next)
    onDirty(JSON.stringify(next) !== JSON.stringify(saved))
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        save.mutate(t, { onSuccess: () => (toast.success("PDF settings saved"), onSaved()), onError: (err) => toast.error(errorMessage(err)) })
      }}
    >
      <FieldGroup>
        <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
          <Field>
            <FieldLabel htmlFor={ids.title}>Title</FieldLabel>
            <Input id={ids.title} maxLength={200} placeholder={form.title} value={t.title} onChange={(e) => set({ title: e.target.value })} />
          </Field>
          <Field>
            <FieldLabel htmlFor={ids.paper}>Paper</FieldLabel>
            <Select value={t.paper} onValueChange={(paper) => set({ paper: paper as PdfTemplate["paper"] })}>
              <SelectTrigger id={ids.paper} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="A4">A4</SelectItem>
                <SelectItem value="LETTER">US Letter</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor={ids.intro}>Text above the answers</FieldLabel>
          <TokenTextarea
            id={ids.intro}
            rows={3}
            maxLength={3000}
            def={form.schema}
            tokens={textTokens(form.schema, { atEnd: true })}
            placeholder="Optional"
            value={t.intro}
            onChange={(intro) => set({ intro })}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={ids.footer}>At the bottom of every page</FieldLabel>
          <Input id={ids.footer} maxLength={300} placeholder="e.g. Company name, address, registration number" value={t.footer} onChange={(e) => set({ footer: e.target.value })} />
        </Field>
        <Toggle
          label="Show the logo"
          description="The one from the form's design. Its main colour is used for headings."
          checked={t.showLogo}
          onChange={(showLogo) => set({ showLogo })}
        />
        <Toggle label="Show response number and date" description="Under the title." checked={t.showDetails} onChange={(showDetails) => set({ showDetails })} />
        <Toggle label="Include unanswered questions" description="Shown with an empty answer." checked={t.showEmpty} onChange={(showEmpty) => set({ showEmpty })} />
        <Toggle
          label="Leave out sensitive answers"
          description="For PDFs that go to other people."
          checked={t.hideSensitive}
          onChange={(hideSensitive) => set({ hideSensitive })}
        />
        <OwnForm form={form} value={t.fillable} onChange={(fillable) => set({ fillable })} />
        <SubmitButton pending={save.isPending} disabled={JSON.stringify(t) === JSON.stringify(saved)} className="w-full">
          Save PDF settings
        </SubmitButton>
      </FieldGroup>
    </form>
  )
}

/** How responses look as PDFs, and the workspace's own PDF form. */
export function PdfSettingsDialog({ formId, open, onOpenChange }: { formId: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  const form = useForm(formId).data
  const template = usePdfTemplate(formId)
  const [dirty, setDirty] = useState(false)
  const close = () => {
    setDirty(false)
    onOpenChange(false)
  }
  const { requestClose, prompt } = useUnsavedGuard(open && dirty, close)

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : requestClose())}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>PDF settings</DialogTitle>
            <DialogDescription>Used when you download responses to this form as PDF.</DialogDescription>
          </DialogHeader>
          {template.isError ? (
            <p className="text-sm text-destructive">{errorMessage(template.error)}</p>
          ) : form && template.data ? (
            <SettingsForm form={form} saved={template.data} onDirty={setDirty} onSaved={close} />
          ) : (
            <Skeleton className="h-96" />
          )}
        </DialogContent>
      </Dialog>
      {prompt}
    </>
  )
}
