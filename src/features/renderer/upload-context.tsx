"use client"

import { createContext, useContext } from "react"

/** Uploads one file for a field and reports progress (0–1). Resolves with the uploadId. */
export type UploadFn = (fieldId: string, file: File, onProgress: (fraction: number) => void, signal: AbortSignal) => Promise<string>

/** Present on the live form only; the builder canvas and preview render a static drop zone. */
export const UploadContext = createContext<UploadFn | null>(null)
export const useUploader = () => useContext(UploadContext)

export interface FileItem {
  key: string
  name: string
  size: number
  status: "uploading" | "done" | "error"
  progress: number
  uploadId?: string
  error?: string
}

/** Starts the id of a file that waits on this device, for forms that work without internet. */
export const LOCAL_FILE = "local:"
export const isLocalFile = (value: unknown): value is string => typeof value === "string" && value.startsWith(LOCAL_FILE)
