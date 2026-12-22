"use client"

import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { FullPageLoader } from "@/components/app/full-page-loader"
import { Logo } from "@/components/app/logo"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { endSession } from "@/features/auth/session"
import { useMe } from "@/features/users/api"
import { lastWorkspace, workspacePath } from "@/lib/navigation"
import { CreateWorkspaceForm } from "./create-workspace-dialog"

/** `/dashboard` → the last used workspace, else the first one, else "create your first workspace". */
export function RootRedirect() {
  const router = useRouter()
  const me = useMe()
  const workspaces = me.data?.workspaces

  useEffect(() => {
    if (me.data === null) void endSession()
    if (!workspaces?.length) return
    const last = lastWorkspace.get()
    const target = workspaces.find((w) => w.slug === last) ?? workspaces[0]!
    router.replace(workspacePath(target.slug))
  }, [me.data, workspaces, router])

  if (!me.data || me.data.workspaces.length > 0) return <FullPageLoader />

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-8 p-4">
      <Logo />
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Create a workspace</CardTitle>
          <CardDescription>You&apos;re not in any workspace yet. Create one, or open an invite link from your email.</CardDescription>
        </CardHeader>
        <CardContent>
          <CreateWorkspaceForm />
        </CardContent>
      </Card>
    </div>
  )
}
