/** Central query keys so invalidation never misses a typo'd key. */
export const queryKeys = {
  me: ["me"] as const,
  providers: ["auth", "providers"] as const,
  members: (workspaceId: string) => ["workspaces", workspaceId, "members"] as const,
  invites: (workspaceId: string) => ["workspaces", workspaceId, "invites"] as const,
  invitePreview: (token: string) => ["invites", token] as const,
}
