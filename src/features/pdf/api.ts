"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api, unwrap } from "@/lib/api/client"
import type { components } from "@/lib/api/schema"
import { queryKeys } from "@/lib/query-keys"

export type PdfTemplate = components["schemas"]["PdfTemplate"]
export type PdfField = components["schemas"]["PdfField"]
export const MAX_PDF_MB = 10

const byForm = (formId: string) => ({ params: { path: { formId } } })

export function usePdfTemplate(formId: string) {
  return useQuery({ queryKey: queryKeys.pdfTemplate(formId), queryFn: async () => (await unwrap(api.GET("/forms/{formId}/pdf-template", byForm(formId)))).template })
}

export function useSavePdfTemplate(formId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: PdfTemplate) => (await unwrap(api.PUT("/forms/{formId}/pdf-template", { ...byForm(formId), body }))).template,
    onSuccess: (template) => qc.setQueryData(queryKeys.pdfTemplate(formId), template),
  })
}

/** The boxes of the uploaded PDF form. */
export function usePdfFields(formId: string, fileId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.pdfFields(formId, fileId ?? ""),
    queryFn: async () => (await unwrap(api.GET("/forms/{formId}/pdf-template/files/{fileId}/fields", { params: { path: { formId, fileId: fileId! } } }))).fields,
    enabled: Boolean(fileId),
    staleTime: Infinity,
    retry: false,
  })
}

/** Uploads a PDF form straight to storage; resolves with its file id once the server has read its boxes. */
export async function uploadPdfForm(formId: string, file: File): Promise<{ fileId: string; fields: PdfField[] }> {
  const ticket = await unwrap(
    api.POST("/forms/{formId}/pdf-template/files", { ...byForm(formId), body: { fileName: file.name, contentType: file.type || "application/pdf", size: file.size } }),
  )
  const res = await fetch(ticket.url, { method: ticket.method, headers: ticket.headers, body: file })
  if (!res.ok) throw new Error(`Upload failed (${res.status})`)
  const { fields } = await unwrap(api.GET("/forms/{formId}/pdf-template/files/{fileId}/fields", { params: { path: { formId, fileId: ticket.uploadId } } }))
  return { fileId: ticket.uploadId, fields }
}
