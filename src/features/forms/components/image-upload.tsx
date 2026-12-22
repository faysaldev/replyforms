"use client"

import { ImagePlusIcon, Trash2Icon } from "lucide-react"
import { useRef, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { AssetImage } from "@/features/renderer/assets"
import { errorMessage } from "@/lib/api/errors"
import { cn } from "@/lib/utils"
import { uploadAsset } from "../api"

const TYPES = "image/png,image/jpeg,image/webp,image/gif"
const MAX_MB = 2

/** Picks and uploads one image. `compact`: a small square button for lists. */
export function ImageUpload({
  workspaceId,
  fileId,
  onChange,
  label,
  disabled,
  compact = false,
  previewClassName,
}: {
  workspaceId: string
  fileId: string | null | undefined
  onChange: (fileId: string | null) => void
  /** What the picture is for, for screen readers: "logo", "picture for Option 1". */
  label: string
  disabled?: boolean
  compact?: boolean
  previewClassName?: string
}) {
  const input = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)

  const pick = async (file: File | undefined) => {
    if (!file) return
    if (file.size > MAX_MB * 1024 * 1024) return void toast.error(`That image is larger than ${MAX_MB} MB`)
    setUploading(true)
    try {
      onChange(await uploadAsset(workspaceId, file))
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setUploading(false)
    }
  }
  const open = () => input.current?.click()
  const verb = fileId ? "Replace" : "Upload"

  return (
    <>
      {compact ? (
        <button
          type="button"
          disabled={disabled || uploading}
          onClick={open}
          aria-label={`${verb} ${label}`}
          title={`${verb} picture`}
          className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md border text-muted-foreground hover:bg-muted"
        >
          {uploading ? <Spinner /> : fileId ? <AssetImage fileId={fileId} className="size-full" /> : <ImagePlusIcon className="size-4" />}
        </button>
      ) : (
        <div className="flex flex-col gap-2">
          {fileId && <AssetImage fileId={fileId} className={cn("rounded-md border", previewClassName)} />}
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" disabled={disabled || uploading} onClick={open} aria-label={`${verb} ${label}`}>
              {uploading ? <Spinner data-icon="inline-start" /> : <ImagePlusIcon data-icon="inline-start" />}
              {verb}
            </Button>
            {fileId && (
              <Button type="button" variant="ghost" size="sm" disabled={disabled || uploading} onClick={() => onChange(null)} aria-label={`Remove ${label}`}>
                <Trash2Icon data-icon="inline-start" /> Remove
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">PNG, JPEG, WebP or GIF, up to {MAX_MB} MB.</p>
        </div>
      )}
      <input
        ref={input}
        type="file"
        accept={TYPES}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          void pick(e.target.files?.[0])
          e.target.value = "" // the same file can be picked again
        }}
      />
    </>
  )
}
