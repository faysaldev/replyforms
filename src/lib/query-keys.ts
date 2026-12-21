/** Central query keys so invalidation never misses a typo'd key. */
export const queryKeys = {
  me: ["me"] as const,
  providers: ["auth", "providers"] as const,
  members: (workspaceId: string) => ["workspaces", workspaceId, "members"] as const,
  invites: (workspaceId: string) => ["workspaces", workspaceId, "invites"] as const,
  invitePreview: (token: string) => ["invites", token] as const,
  forms: (workspaceId: string) => ["workspaces", workspaceId, "forms"] as const,
  formList: (workspaceId: string, filters: { status: string; q: string }) => ["workspaces", workspaceId, "forms", filters] as const,
  form: (formId: string) => ["forms", formId] as const,
  formVersions: (formId: string) => ["forms", formId, "versions"] as const,
  submissions: (formId: string) => ["forms", formId, "submissions"] as const,
  submissionList: (formId: string, filters: object) => ["forms", formId, "submissions", "list", filters] as const,
  submission: (id: string) => ["submissions", id] as const,
  exportJob: (jobId: string) => ["exports", jobId] as const,
  integrations: (formId: string) => ["forms", formId, "integrations"] as const,
  fileUrl: (fileId: string) => ["files", fileId] as const,
  analytics: (formId: string, kind: string, range: string) => ["forms", formId, "analytics", kind, range] as const,
}
