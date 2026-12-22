"use client"

import { DownloadIcon, FileIcon } from "lucide-react"
import Link from "next/link"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { openFile, useFilePreview } from "@/features/responses/api"
import { fileSize } from "@/features/responses/format"
import { useWorkspace } from "@/features/workspaces/context"
import { errorMessage } from "@/lib/api/errors"
import { formatRelative } from "@/lib/format"
import { workspacePath } from "@/lib/navigation"
import type { QuestionSummary } from "../api"

type LatestFile = Extract<QuestionSummary, { kind: "files" }>["latest"][number]

/** The server shows only these; anything else is saved instead. */
const PICTURES: ReadonlySet<string> = new Set(["image/png", "image/jpeg", "image/gif", "image/webp", "image/avif"])

function Picture({ file }: { file: LatestFile }) {
  const preview = useFilePreview(file.fileId)
  if (preview.isPending) return <Skeleton className="size-full rounded-none" />
  if (preview.isError) return <FileIcon className="size-6 text-muted-foreground" aria-hidden />
  // eslint-disable-next-line @next/next/no-img-element -- a private link that expires: nothing to optimise or cache
  return <img src={preview.data} alt="" loading="lazy" className="size-full object-cover" />
}

/** The newest uploads: pictures as pictures, everything by name, each with its response. */
export function LatestFiles({ files, formId }: { files: LatestFile[]; formId: string }) {
  const { workspace } = useWorkspace()
  if (files.length === 0) return <p className="text-sm text-muted-foreground">These files aren&apos;t shown here. Open individual responses to see them.</p>
  return (
    <ul className="grid grid-cols-2 gap-3">
      {files.map((f) => (
        <li key={f.fileId} className="flex min-w-0 flex-col overflow-hidden rounded-lg border">
          <Link
            href={workspacePath(workspace.slug, `/forms/${formId}/responses?response=${f.responseId}`)}
            aria-label={`Open the response with ${f.name}`}
            className="flex aspect-[4/3] items-center justify-center bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          >
            {PICTURES.has(f.mime) ? <Picture file={f} /> : <FileIcon className="size-6 text-muted-foreground" aria-hidden />}
          </Link>
          <div className="flex items-center gap-1 py-1 pr-1 pl-2.5">
            <p className="min-w-0 flex-1 text-sm">
              <span className="block truncate" title={f.name}>
                {f.name}
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {fileSize(f.size)} · {formatRelative(f.at)}
              </span>
            </p>
            <Button variant="ghost" size="icon-sm" aria-label={`Download ${f.name}`} onClick={() => openFile(f.fileId).catch((e) => toast.error(errorMessage(e)))}>
              <DownloadIcon />
            </Button>
          </div>
        </li>
      ))}
    </ul>
  )
}
