import { api, unwrap } from "@/lib/api/client"
import { ApiError } from "@/lib/api/errors"
import type { UploadFn } from "@/features/renderer/upload-context"

/**
 * Respondent upload: ask the API for a presigned PUT, then send the bytes straight to object
 * storage with XMLHttpRequest (fetch has no upload progress). Returns the uploadId to submit.
 */
export function createUploader(slug: string, accessToken?: string): UploadFn {
  return async (fieldId, file, onProgress, signal) => {
    const contentType = file.type || "application/octet-stream"
    const ticket = await unwrap(
      api.POST("/public/forms/{slug}/uploads", { params: { path: { slug } }, body: { fieldId, fileName: file.name, contentType, size: file.size, accessToken } }),
    )
    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open(ticket.method, ticket.url)
      for (const [name, value] of Object.entries(ticket.headers)) xhr.setRequestHeader(name, value)
      xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total)
      xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new ApiError(xhr.status, "INTERNAL_ERROR", `Upload failed (${xhr.status})`)))
      xhr.onerror = () => reject(new ApiError(0, "NETWORK_ERROR", "Network error while uploading"))
      xhr.onabort = () => reject(new Error("Upload cancelled"))
      signal.addEventListener("abort", () => xhr.abort(), { once: true })
      xhr.send(file)
    })
    return ticket.uploadId
  }
}
