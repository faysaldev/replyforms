"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api, unwrap } from "@/lib/api/client"
import { queryKeys } from "@/lib/query-keys"
import type { LoginValues, RegisterValues } from "./schemas"

export function useProviders() {
  return useQuery({
    queryKey: queryKeys.providers,
    queryFn: () => unwrap(api.GET("/auth/providers")),
    staleTime: Infinity,
  })
}

export function useLogin() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: LoginValues) => unwrap(api.POST("/auth/login", { body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.me }),
  })
}

export function useRegister() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: RegisterValues) => unwrap(api.POST("/auth/register", { body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.me }),
  })
}

/**
 * After it, go on with leaveApp(): the pages someone visited stay in memory until the next
 * full page load, with whatever was on them.
 */
export function useLogout() {
  return useMutation({
    mutationFn: (scope: "this" | "all" = "this") =>
      unwrap(scope === "all" ? api.POST("/auth/logout-all") : api.POST("/auth/logout")),
  })
}

export function useForgotPassword() {
  return useMutation({ mutationFn: (email: string) => unwrap(api.POST("/auth/forgot-password", { body: { email } })) })
}

export function useResetPassword() {
  return useMutation({
    mutationFn: (body: { token: string; password: string }) => unwrap(api.POST("/auth/reset-password", { body })),
  })
}

export function useVerifyEmail() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (token: string) => unwrap(api.POST("/auth/verify-email", { body: { token } })),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.me }),
  })
}

export function useResendVerification() {
  return useMutation({ mutationFn: () => unwrap(api.POST("/auth/resend-verification")) })
}
