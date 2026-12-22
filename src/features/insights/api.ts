"use client"

import { useQuery } from "@tanstack/react-query"
import { api, unwrap } from "@/lib/api/client"
import type { components } from "@/lib/api/schema"
import { queryKeys } from "@/lib/query-keys"

export type Range = "7d" | "30d" | "90d" | "365d" | "all"
export type Overview = components["schemas"]["AnalyticsOverview"]
export type Funnel = components["schemas"]["AnalyticsFunnel"]
export type Audience = components["schemas"]["AnalyticsAudience"]
export type QuestionSummary = components["schemas"]["QuestionSummary"]

/** Days start and end where the reader is. */
export const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
const opts = (formId: string, range: Range) => ({ params: { path: { formId }, query: { range, timeZone } } })

export const useOverview = (formId: string, range: Range) =>
  useQuery({
    queryKey: queryKeys.analytics(formId, "overview", range),
    queryFn: () => unwrap(api.GET("/forms/{formId}/analytics/overview", opts(formId, range))),
    placeholderData: (p) => p,
  })

export const useFunnel = (formId: string, range: Range) =>
  useQuery({
    queryKey: queryKeys.analytics(formId, "funnel", range),
    queryFn: () => unwrap(api.GET("/forms/{formId}/analytics/funnel", opts(formId, range))),
    placeholderData: (p) => p,
  })

export const useQuestions = (formId: string, range: Range) =>
  useQuery({
    queryKey: queryKeys.analytics(formId, "questions", range),
    queryFn: () => unwrap(api.GET("/forms/{formId}/analytics/questions", opts(formId, range))),
    placeholderData: (p) => p,
  })

export const useAudience = (formId: string, range: Range) =>
  useQuery({
    queryKey: queryKeys.analytics(formId, "audience", range),
    queryFn: () => unwrap(api.GET("/forms/{formId}/analytics/audience", opts(formId, range))),
    placeholderData: (p) => p,
  })
