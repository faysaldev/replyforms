"use client"

import { FileIcon, UploadIcon, XIcon } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import type { FormField } from "@/features/forms/types"
import { cn } from "@/lib/utils"
import type { FileItem, UploadFn } from "./upload-context"

const MB = 1024 * 1024
const formatSize = (bytes: number) => (bytes < MB ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / MB).toFixed(1)} MB`)

function accepts(file: File, allowed: string[] | undefined) {
  if (!allowed?.length) return true
  const name = file.name.toLowerCase()
  const type = (file.type || "application/octet-stream").toLowerCase()
  return allowed.some((raw) => {
    const rule = raw.trim().toLowerCase()
    if (rule.startsWith(".")) return name.endsWith(rule)
    if (rule.endsWith("/*")) return type.startsWith(rule.slice(0, -1))
    return type === rule
  })
}

/**
 * Live file question: validates locally (count, size, type) for instant feedback, then
 * uploads straight to storage with progress. The server re-checks everything.
 */
export function FileUploadControl({
  field,
  id,
  value,
  onChange,
  onBlur,
  invalid,
  upload,
}: {
  field: FormField
  id: string
  value: FileItem[]
  onChange: (next: FileItem[]) => void
  onBlur?: () => void
  invalid?: boolean
  upload: UploadFn
}) {
  const input = useRef<HTMLInputElement>(null)
  const aborts = useRef(new Map<string, AbortController>())
  // This component owns the list: uploads finish asynchronously, and functional updates
  // guarantee no progress/finish event is applied to a stale copy. The form gets every change.
  const [items, setItems] = useState<FileItem[]>(value)
  const [dragging, setDragging] = useState(false)
  // Latest callback in a ref: parents pass a new function each render, and depending on it
  // would re-sync (and re-render the form) on every render.
  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])
  const mounted = useRef(false)
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true // the initial list is already the form's value
      return
    }
    onChangeRef.current(items)
  }, [items])
  useEffect(() => {
    const pending = aborts.current
    return () => pending.forEach((c) => c.abort()) // leaving the page cancels uploads
  }, [])
  const [notice, setNotice] = useState<string | null>(null)
  const v = field.validation ?? {}
  const maxFiles = v.maxFiles ?? 1
  const maxMB = v.maxFileMB ?? 10
  const accept = v.allowedFileTypes?.join(",")

  const patch = (key: string, update: Partial<FileItem>) => setItems((list) => list.map((f) => (f.key === key ? { ...f, ...update } : f)))

  const addFiles = (files: File[]) => {
    setNotice(null)
    const room = maxFiles - items.length
    if (room <= 0) {
      setNotice(`You can upload at most ${maxFiles} file${maxFiles > 1 ? "s" : ""}.`)
      return
    }
    const picked = files.slice(0, room)
    if (files.length > room) setNotice(`Only the first ${room} file${room > 1 ? "s were" : " was"} added (limit ${maxFiles}).`)

    const fresh: FileItem[] = picked.map((file) => {
      const key = crypto.randomUUID()
      if (file.size > maxMB * MB) return { key, name: file.name, size: file.size, status: "error", progress: 0, error: `Larger than ${maxMB} MB` }
      if (!accepts(file, v.allowedFileTypes)) return { key, name: file.name, size: file.size, status: "error", progress: 0, error: "File type not allowed" }
      return { key, name: file.name, size: file.size, status: "uploading", progress: 0 }
    })
    setItems((list) => [...list, ...fresh])

    fresh.forEach((item, i) => {
      if (item.status !== "uploading") return
      const controller = new AbortController()
      aborts.current.set(item.key, controller)
      upload(field.id, picked[i]!, (progress) => patch(item.key, { progress }), controller.signal)
        .then((uploadId) => patch(item.key, { status: "done", progress: 1, uploadId }))
        .catch((err: Error) => {
          if (!controller.signal.aborted) patch(item.key, { status: "error", error: err.message || "Upload failed" })
        })
        .finally(() => aborts.current.delete(item.key))
    })
  }

  const remove = (key: string) => {
    aborts.current.get(key)?.abort()
    setItems((list) => list.filter((f) => f.key !== key))
  }

  const full = items.length >= maxFiles

  return (
    <div className="flex flex-col gap-2">
      {!full && (
        <button
          type="button"
          id={id}
          onClick={() => input.current?.click()}
          onBlur={onBlur}
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            addFiles([...e.dataTransfer.files])
          }}
          className={cn(
            "flex flex-col items-center gap-1.5 rounded-xl border border-dashed px-4 py-6 text-center transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none",
            dragging && "border-primary bg-primary/5",
            invalid && "border-destructive",
          )}
        >
          <UploadIcon className="size-5 text-muted-foreground" />
          <span className="text-sm font-medium">Click to upload or drag and drop</span>
          <span className="text-xs text-muted-foreground">
            Up to {maxFiles} file{maxFiles > 1 ? "s" : ""}, {maxMB} MB each{v.allowedFileTypes?.length ? ` · ${v.allowedFileTypes.join(", ")}` : ""}
          </span>
        </button>
      )}
      <input
        ref={input}
        type="file"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        accept={accept}
        multiple={maxFiles > 1}
        onChange={(e) => {
          addFiles([...(e.target.files ?? [])])
          e.target.value = "" // allow picking the same file again
        }}
      />
      {notice && <p className="text-sm text-muted-foreground">{notice}</p>}
      {items.length > 0 && (
        <ul className="flex flex-col gap-2" aria-label="Selected files">
          {items.map((f) => (
            <li key={f.key} className={cn("flex items-center gap-3 rounded-lg border px-3 py-2", f.status === "error" && "border-destructive/50 bg-destructive/5")}>
              <FileIcon className="size-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{f.name}</p>
                {f.status === "uploading" ? (
                  <Progress value={Math.round(f.progress * 100)} className="mt-1 h-1" aria-label={`Uploading ${f.name}`} />
                ) : (
                  <p className={cn("text-xs", f.status === "error" ? "text-destructive" : "text-muted-foreground")}>
                    {f.status === "error" ? f.error : `${formatSize(f.size)} · Uploaded`}
                  </p>
                )}
              </div>
              <Button type="button" variant="ghost" size="icon-xs" aria-label={`Remove ${f.name}`} onClick={() => remove(f.key)}>
                <XIcon />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
