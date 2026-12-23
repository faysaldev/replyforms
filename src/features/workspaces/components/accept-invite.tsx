"use client"

import { MailIcon } from "lucide-react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { toast } from "sonner"
import { FullPageLoader } from "@/components/app/full-page-loader"
import { Logo, LogoMark } from "@/components/app/logo"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Spinner } from "@/components/ui/spinner"
import { leaveApp } from "@/features/auth/session"
import { useLogout } from "@/features/auth/api"
import { useMe } from "@/features/users/api"
import { errorMessage } from "@/lib/api/errors"
import { workspacePath } from "@/lib/navigation"
import { useAcceptInvite, useInvitePreview } from "../api"
import { ROLE_LABEL } from "../roles"

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-8 p-4">
      <Link href="/">
        <Logo />
      </Link>
      <Card className="w-full max-w-md">{children}</Card>
    </div>
  )
}

export function AcceptInvite() {
  const { token } = useParams<{ token: string }>()
  const router = useRouter()
  const preview = useInvitePreview(token)
  const me = useMe()
  const accept = useAcceptInvite(token)
  const logout = useLogout()
  const here = `/invites/${token}`

  if (preview.isPending || me.isPending) return <FullPageLoader />

  if (preview.isError) {
    return (
      <Shell>
        <CardHeader>
          <CardTitle>Invite not available</CardTitle>
          <CardDescription>{errorMessage(preview.error)} Ask the person who invited you to send a new one.</CardDescription>
        </CardHeader>
        <CardFooter>
          <Button asChild className="w-full">
            <Link href="/">Go to ReplyForms</Link>
          </Button>
        </CardFooter>
      </Shell>
    )
  }

  const invite = preview.data
  const user = me.data?.user
  const emailMatches = user?.email.toLowerCase() === invite.email
  const qs = (path: string) => `${path}?next=${encodeURIComponent(here)}&email=${encodeURIComponent(invite.email)}`

  return (
    <Shell>
      <CardHeader className="items-center text-center">
        <LogoMark className="mx-auto mb-2 size-12 text-lg" />
        <CardTitle className="text-xl">Join {invite.workspace.name}</CardTitle>
        <CardDescription>
          {invite.invitedByName ?? "A teammate"} invited you as {ROLE_LABEL[invite.role].toLowerCase()}.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <MailIcon className="size-4" /> Sent to {invite.email}
        </p>
      </CardContent>
      <CardFooter className="flex-col gap-2">
        {!user ? (
          <>
            <Button asChild className="w-full">
              <Link href={qs("/register")}>Create an account to join</Link>
            </Button>
            <Button asChild variant="outline" className="w-full">
              <Link href={qs("/login")}>I already have an account</Link>
            </Button>
          </>
        ) : emailMatches ? (
          <Button
            className="w-full"
            disabled={accept.isPending}
            onClick={() =>
              accept.mutate(undefined, {
                onSuccess: ({ workspace }) => {
                  toast.success(`Welcome to ${workspace.name}`)
                  router.replace(workspacePath(workspace.slug))
                },
                onError: (e) => toast.error(errorMessage(e)),
              })
            }
          >
            {accept.isPending && <Spinner data-icon="inline-start" />}
            Accept invite
          </Button>
        ) : (
          <>
            <p className="text-center text-sm text-muted-foreground">
              You&apos;re signed in as <span className="font-medium text-foreground">{user.email}</span>. This invite is for {invite.email}.
            </p>
            <Button
              variant="outline"
              className="w-full"
              disabled={logout.isPending}
              onClick={() => logout.mutate("this", { onSettled: () => leaveApp(qs("/login")) })}
            >
              Sign in with a different account
            </Button>
          </>
        )}
      </CardFooter>
    </Shell>
  )
}
