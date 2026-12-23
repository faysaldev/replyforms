import type { components } from "@/lib/api/schema"

export type Role = components["schemas"]["Workspace"]["role"]
export type InvitableRole = Exclude<Role, "OWNER">

// Same hierarchy as the server's workspaces.policy.ts. UI hints only; the API enforces it.
const RANK: Record<Role, number> = { OWNER: 50, ADMIN: 40, EDITOR: 30, REVIEWER: 20, VIEWER: 10 }

export const ROLES: Role[] = ["OWNER", "ADMIN", "EDITOR", "REVIEWER", "VIEWER"]
export const INVITABLE_ROLES: InvitableRole[] = ["ADMIN", "EDITOR", "REVIEWER", "VIEWER"]

export const ROLE_LABEL: Record<Role, string> = {
  OWNER: "Owner",
  ADMIN: "Admin",
  EDITOR: "Editor",
  REVIEWER: "Reviewer",
  VIEWER: "Viewer",
}

export const ROLE_DESCRIPTION: Record<Role, string> = {
  OWNER: "Full control, including billing and deleting the workspace",
  ADMIN: "Manage members, invites and workspace settings",
  EDITOR: "Create and edit forms, manage responses and contacts",
  REVIEWER: "Review responses, approve, and work on contacts and tasks",
  VIEWER: "Read-only access",
}

export const hasRole = (actual: Role, required: Role) => RANK[actual] >= RANK[required]

/** Roles `actor` may assign to someone who currently has `target`; empty = cannot manage them. */
export function assignableRoles(actor: Role, target: Role): Role[] {
  if (actor === "OWNER") return ROLES
  if (actor === "ADMIN" && RANK[target] < RANK.ADMIN) return ROLES.filter((r) => RANK[r] <= RANK.ADMIN)
  return []
}
