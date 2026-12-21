import type { Metadata } from "next"
import { AccountView } from "@/features/users/components/account-view"
import { WorkspacePage } from "@/features/workspaces/components/workspace-page"

export const metadata: Metadata = { title: "Account" }

export default function AccountPage() {
  return (
    <WorkspacePage>
      <AccountView />
    </WorkspacePage>
  )
}
