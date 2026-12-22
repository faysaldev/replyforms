"use client"

import { useQuery } from "@tanstack/react-query"
import { ImageIcon } from "lucide-react"
import { createContext, useContext } from "react"
import { api, unwrap } from "@/lib/api/client"
import { queryKeys } from "@/lib/query-keys"
import { cn } from "@/lib/utils"

/** Where a live form's images are served from. Null in the app, where images need a signed link. */
export const AssetsUrlContext = createContext<string | null>(null)

/** A short-lived link to an uploaded image, for people signed in to the workspace. */
export function useAssetUrl(fileId: string | null | undefined): string | null {
  const url = useQuery({
    queryKey: queryKeys.fileUrl(fileId ?? ""),
    queryFn: async () => (await unwrap(api.GET("/files/{fileId}/url", { params: { path: { fileId: fileId! } } }))).url,
    enabled: Boolean(fileId),
    staleTime: 240_000,
  })
  return fileId ? (url.data ?? null) : null
}

interface ImageProps {
  fileId: string | undefined
  className?: string
}

function Picture({ src, className }: { src: string | null; className?: string }) {
  if (!src)
    return (
      <span className={cn("flex items-center justify-center bg-muted text-muted-foreground", className)}>
        <ImageIcon className="size-6" aria-hidden />
      </span>
    )
  // eslint-disable-next-line @next/next/no-img-element -- redirects to a signed storage link; next/image can't optimise it
  return <img src={src} alt="" loading="lazy" className={cn("object-cover", className)} />
}

function SignedImage({ fileId, className }: ImageProps) {
  return <Picture src={useAssetUrl(fileId)} className={className} />
}

/** An option's picture. Decorative: the option's label always says the same in text. */
export function AssetImage({ fileId, className }: ImageProps) {
  const base = useContext(AssetsUrlContext)
  if (!fileId || base) return <Picture src={fileId ? `${base}/${fileId}` : null} className={className} />
  return <SignedImage fileId={fileId} className={className} />
}
