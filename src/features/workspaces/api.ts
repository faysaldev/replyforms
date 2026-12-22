"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api, unwrap } from "@/lib/api/client"
import type { components } from "@/lib/api/schema"
import { queryKeys } from "@/lib/query-keys"
import type { Me } from "@/features/users/api"
import type { InvitableRole, Role } from "./roles"

export type Workspace = components["schemas"]["Workspace"]
export type Member = components["schemas"]["WorkspaceMember"]
export type Invite = components["schemas"]["WorkspaceInvite"]

const path = (workspaceId: string) => ({ params: { path: { workspaceId } } })

/** Keep the workspace list inside `me` in sync without refetching. */
function patchWorkspaces(qc: ReturnType<typeof useQueryClient>, update: (list: Workspace[]) => Workspace[]) {
  qc.setQueryData<Me | null>(queryKeys.me, (me) => (me ? { ...me, workspaces: update(me.workspaces) } : me))
}

export function useCreateWorkspace() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (name: string) => unwrap(api.POST("/workspaces", { body: { name } })),
    onSuccess: ({ workspace }) => patchWorkspaces(qc, (list) => [...list, workspace]),
  })
}

export function useUpdateWorkspace(workspaceId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { name?: string; slug?: string }) =>
      unwrap(api.PATCH("/workspaces/{workspaceId}", { ...path(workspaceId), body })),
    onSuccess: ({ workspace }) => patchWorkspaces(qc, (list) => list.map((w) => (w.id === workspace.id ? workspace : w))),
  })
}

export type BrandKit = components["schemas"]["BrandKit"]

/** Colours, font and logo shared by the workspace's forms. */
export function useUpdateBrandKit(workspaceId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { brandKit: BrandKit | null; applyToAll?: boolean }) => unwrap(api.PUT("/workspaces/{workspaceId}/brand-kit", { ...path(workspaceId), body })),
    onSuccess: ({ workspace }, { applyToAll }) => {
      patchWorkspaces(qc, (list) => list.map((w) => (w.id === workspace.id ? workspace : w)))
      if (applyToAll) void qc.invalidateQueries({ queryKey: ["forms"] })
    },
  })
}

export function useDeleteWorkspace(workspaceId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => unwrap(api.DELETE("/workspaces/{workspaceId}", path(workspaceId))),
    onSuccess: () => patchWorkspaces(qc, (list) => list.filter((w) => w.id !== workspaceId)),
  })
}

export function useMembers(workspaceId: string) {
  return useQuery({
    queryKey: queryKeys.members(workspaceId),
    queryFn: async () => (await unwrap(api.GET("/workspaces/{workspaceId}/members", path(workspaceId)))).members,
  })
}

export function useUpdateMemberRole(workspaceId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: Role }) =>
      unwrap(
        api.PATCH("/workspaces/{workspaceId}/members/{userId}", {
          params: { path: { workspaceId, userId } },
          body: { role },
        }),
      ),
    onSuccess: ({ member }) => {
      qc.setQueryData<Member[]>(queryKeys.members(workspaceId), (list) =>
        list?.map((m) => (m.userId === member.userId ? member : m)),
      )
      // My own role may have changed (e.g. handing over ownership).
      void qc.invalidateQueries({ queryKey: queryKeys.me })
    },
  })
}

export function useRemoveMember(workspaceId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (userId: string) =>
      unwrap(api.DELETE("/workspaces/{workspaceId}/members/{userId}", { params: { path: { workspaceId, userId } } })),
    onSuccess: (_data, userId) => {
      qc.setQueryData<Member[]>(queryKeys.members(workspaceId), (list) => list?.filter((m) => m.userId !== userId))
      void qc.invalidateQueries({ queryKey: queryKeys.me })
    },
  })
}

export function useInvites(workspaceId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.invites(workspaceId),
    queryFn: async () => (await unwrap(api.GET("/workspaces/{workspaceId}/invites", path(workspaceId)))).invites,
    enabled,
  })
}

export function useCreateInvite(workspaceId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { email: string; role: InvitableRole }) =>
      unwrap(api.POST("/workspaces/{workspaceId}/invites", { ...path(workspaceId), body })),
    onSuccess: ({ invite }) =>
      qc.setQueryData<Invite[]>(queryKeys.invites(workspaceId), (list = []) => [
        invite,
        ...list.filter((i) => i.email !== invite.email),
      ]),
  })
}

export function useRevokeInvite(workspaceId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (inviteId: string) =>
      unwrap(
        api.DELETE("/workspaces/{workspaceId}/invites/{inviteId}", { params: { path: { workspaceId, inviteId } } }),
      ),
    onSuccess: (_data, inviteId) =>
      qc.setQueryData<Invite[]>(queryKeys.invites(workspaceId), (list) => list?.filter((i) => i.id !== inviteId)),
  })
}

export function useInvitePreview(token: string) {
  return useQuery({
    queryKey: queryKeys.invitePreview(token),
    queryFn: async () => (await unwrap(api.GET("/invites/{token}", { params: { path: { token } } }))).invite,
    retry: false,
  })
}

export function useAcceptInvite(token: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => unwrap(api.POST("/invites/{token}/accept", { params: { path: { token } } })),
    onSuccess: ({ workspace }) => patchWorkspaces(qc, (list) => [...list.filter((w) => w.id !== workspace.id), workspace]),
  })
}
