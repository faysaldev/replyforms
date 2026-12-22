"use client"

import { ArrowRightIcon, FileTextIcon, MailWarningIcon, PlusIcon, UserPlusIcon, UserRoundCogIcon, type LucideIcon } from "lucide-react"
import Link from "next/link"
import { toast } from "sonner"
import { PageHeader } from "@/components/app/page-header"
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useResendVerification } from "@/features/auth/api"
import { useForms } from "@/features/forms/api"
import { errorMessage } from "@/lib/api/errors"
import { workspacePath } from "@/lib/navigation"
import { useWorkspace } from "../context"
import { ROLE_LABEL } from "../roles"

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"
}

function StartCard({ icon: Icon, title, description, href }: { icon: LucideIcon; title: string; description: string; href: string }) {
  return (
    <Link href={href} className="group rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <Card className="h-full transition-colors group-hover:border-foreground/20">
        <CardHeader>
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex size-9 items-center justify-center rounded-lg border bg-muted/50">
              <Icon className="size-4" />
            </span>
            <ArrowRightIcon className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </div>
          <CardTitle className="text-base">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
      </Card>
    </Link>
  )
}

export function HomeView() {
  const { user, workspace, can } = useWorkspace()
  const resend = useResendVerification()
  const forms = useForms(workspace.id, { status: "active", q: "" }).data?.pages[0]?.forms
  const todo = {
    form: forms?.length === 0,
    team: workspace.memberCount === 1,
    profile: !user.name,
  }
  const firstName = user.name?.split(" ")[0]

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <PageHeader
        title={`${greeting()}${firstName ? `, ${firstName}` : ""}`}
        description={`Here's what's happening in ${workspace.name}.`}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href={workspacePath(workspace.slug, "/forms")}>All forms</Link>
            </Button>
            {can("EDITOR") && (
              <Button asChild>
                <Link href={workspacePath(workspace.slug, "/forms?new=1")}>
                  <PlusIcon data-icon="inline-start" /> New form
                </Link>
              </Button>
            )}
          </>
        }
      />

      {!user.emailVerified && (
        <Alert>
          <MailWarningIcon />
          <AlertTitle>Verify your email</AlertTitle>
          <AlertDescription>We sent a link to {user.email}. Verifying keeps your account recoverable.</AlertDescription>
          <AlertAction>
            <Button
              size="sm"
              variant="outline"
              disabled={resend.isPending || resend.isSuccess}
              onClick={() =>
                resend.mutate(undefined, {
                  onSuccess: () => toast.success("Verification email sent"),
                  onError: (e) => toast.error(errorMessage(e)),
                })
              }
            >
              {resend.isSuccess ? "Sent" : "Resend email"}
            </Button>
          </AlertAction>
        </Alert>
      )}

      <section aria-labelledby="overview" className="grid gap-4 sm:grid-cols-3">
        <h2 id="overview" className="sr-only">
          Overview
        </h2>
        {[
          { label: "Members", value: workspace.memberCount },
          { label: "Plan", value: workspace.plan.charAt(0) + workspace.plan.slice(1).toLowerCase() },
          { label: "Your role", value: ROLE_LABEL[workspace.role] },
        ].map((stat) => (
          <Card key={stat.label} className="gap-1 py-4">
            <CardContent className="px-4">
              <p className="text-xs text-muted-foreground">{stat.label}</p>
              <p className="text-2xl font-semibold tabular-nums">{stat.value}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      {/* Only what is still to do. */}
      {(todo.form || todo.team || todo.profile) && (
        <section aria-labelledby="get-started" className="space-y-3">
          <h2 id="get-started" className="text-sm font-medium text-muted-foreground">
            Get started
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {todo.form && (
              <StartCard
                icon={FileTextIcon}
                title="Create your first form"
                description="Drag and drop fields, then share a link."
                href={workspacePath(workspace.slug, can("EDITOR") ? "/forms?new=1" : "/forms")}
              />
            )}
            {todo.team && (
              <StartCard
                icon={UserPlusIcon}
                title="Invite your team"
                description={can("ADMIN") ? "Add editors, reviewers and admins." : "Ask an admin to invite teammates."}
                href={workspacePath(workspace.slug, "/settings?tab=members")}
              />
            )}
            {todo.profile && (
              <StartCard icon={UserRoundCogIcon} title="Complete your profile" description="Your name and password." href={workspacePath(workspace.slug, "/account")} />
            )}
          </div>
        </section>
      )}
    </div>
  )
}
