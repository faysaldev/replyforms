"use client"

import { ArrowRightIcon, FileTextIcon, MailWarningIcon, PlusIcon, UserPlusIcon, UserRoundCogIcon, type LucideIcon } from "lucide-react"
import Link from "next/link"
import { useId, useState, type ReactNode } from "react"
import { toast } from "sonner"
import { PageHeader } from "@/components/app/page-header"
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { useApprovals } from "@/features/approvals/api"
import { useAuditLog } from "@/features/audit/api"
import { AuditLine } from "@/features/audit/components/audit-settings"
import { useResendVerification } from "@/features/auth/api"
import { useForms } from "@/features/forms/api"
import { StatusBadge } from "@/features/forms/components/status-badge"
import { useRecentResponses } from "@/features/responses/api"
import { StageLabel } from "@/features/responses/components/stage"
import { useTasks, type Task } from "@/features/tasks/api"
import { TaskDialog } from "@/features/tasks/components/task-dialog"
import { TaskRow } from "@/features/tasks/components/task-row"
import { errorMessage } from "@/lib/api/errors"
import { formatRelative } from "@/lib/format"
import { workspacePath } from "@/lib/navigation"
import { useWorkspace } from "../context"

/** Rows per section: enough to see what is going on, the rest is one click away. */
const ROWS = 5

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

interface PanelProps {
  title: string
  /** How many there are in all, when that asks for attention. */
  count?: number
  /** Where the rest is, if there is such a place. */
  href?: string
  query: { isPending: boolean; isError: boolean; error: unknown }
  /** Said when there are no rows. */
  empty: string | null
  children: ReactNode
}

function Panel({ title, count, href, query, empty, children }: PanelProps) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col rounded-xl border bg-card">
      <div className="flex min-h-12 items-center gap-2 border-b px-4">
        <h2 id={id} className="text-sm font-semibold">
          {title}
        </h2>
        {!!count && <Badge>{count > 99 ? "99+" : count}</Badge>}
        {href && (
          <Button variant="ghost" size="sm" className="-mr-2 ml-auto" asChild>
            <Link href={href} aria-label={`See all: ${title.toLowerCase()}`}>
              See all
            </Link>
          </Button>
        )}
      </div>
      {query.isError ? (
        <p className="p-4 text-sm text-destructive">{errorMessage(query.error)}</p>
      ) : query.isPending ? (
        <div className="flex flex-col gap-3 p-4" role="status" aria-label={`Loading: ${title.toLowerCase()}`}>
          <Skeleton className="h-9" />
          <Skeleton className="h-9" />
        </div>
      ) : empty ? (
        <p className="p-4 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="divide-y">{children}</ul>
      )}
    </section>
  )
}

/** Two lines and something at the end; the whole row is the link. */
function Row({ href, title, detail, end }: { href: string; title: string; detail: ReactNode; end?: ReactNode }) {
  return (
    <li>
      <Link href={href} className="flex items-center gap-3 px-4 py-3 text-sm outline-none hover:bg-muted/50 focus-visible:bg-muted">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{title}</span>{" "}
          <span className="block truncate text-xs text-muted-foreground">{detail}</span>
        </span>{" "}
        {end}
      </Link>
    </li>
  )
}

const NO_NAME = "Response without a name"

export function HomeView() {
  const { user, workspace, can } = useWorkspace()
  const path = (to: string) => workspacePath(workspace.slug, to)
  const resend = useResendVerification()
  const formList = useForms(workspace.id, { status: "active", q: "" })
  const forms = formList.data?.pages[0]?.forms
  const responses = useRecentResponses(workspace.id)
  const approvals = useApprovals("mine")
  const waiting = approvals.data?.pages[0]?.waitingForMe ?? 0
  const tasks = useTasks({ view: "open", assignee: "me" })
  const activity = useAuditLog({}, can("ADMIN"))
  const [editing, setEditing] = useState<Task | null>(null)
  const todo = { form: forms?.length === 0, team: workspace.memberCount === 1 && can("ADMIN"), profile: !user.name }
  const firstName = user.name?.split(" ")[0]

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <PageHeader
        title={`${greeting()}${firstName ? `, ${firstName}` : ""}`}
        description={`Here's what's happening in ${workspace.name}.`}
        actions={
          can("EDITOR") && (
            <Button asChild>
              <Link href={path("/forms?new=1")}>
                <PlusIcon data-icon="inline-start" /> New form
              </Link>
            </Button>
          )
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

      {/* Only what is still to do. */}
      {(todo.form || todo.team || todo.profile) && (
        <section aria-labelledby="get-started" className="space-y-3">
          <h2 id="get-started" className="text-sm font-medium text-muted-foreground">
            Get started
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {todo.form && <StartCard icon={FileTextIcon} title="Create your first form" description="Drag and drop fields, then share a link." href={path(can("EDITOR") ? "/forms?new=1" : "/forms")} />}
            {todo.team && (
              <StartCard
                icon={UserPlusIcon}
                title="Invite your team"
                description="Add editors, reviewers and admins."
                href={path("/settings?tab=members")}
              />
            )}
            {todo.profile && <StartCard icon={UserRoundCogIcon} title="Complete your profile" description="Your name and password." href={path("/account")} />}
          </div>
        </section>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-2 lg:gap-6">
        <Panel title="Waiting for your approval" count={waiting} href={path("/approvals")} query={approvals} empty={waiting === 0 ? "Nothing waits for your yes or no." : null}>
          {approvals.data?.pages[0]?.approvals.slice(0, ROWS).map((a) => (
            <Row
              key={a.id}
              href={path(`/approvals?open=${a.id}`)}
              title={a.respondent ?? NO_NAME}
              detail={`${a.form.title} · ${formatRelative(a.createdAt)}`}
              end={a.total && <span className="shrink-0 font-medium tabular-nums">{a.total}</span>}
            />
          ))}
        </Panel>
        <Panel title="Your tasks" count={tasks.data?.pages[0]?.total} href={path("/tasks?assignee=me")} query={tasks} empty={tasks.data?.pages[0]?.tasks.length === 0 ? "No open tasks." : null}>
          {tasks.data?.pages[0]?.tasks.slice(0, ROWS).map((t) => (
            <TaskRow key={t.id} task={t} linked onEdit={() => setEditing(t)} />
          ))}
        </Panel>
        <Panel title="New responses" query={responses} empty={responses.data?.length === 0 ? "Responses show up here as soon as someone submits a form." : null}>
          {responses.data?.map((r) => (
            <Row
              key={r.id}
              href={path(`/forms/${r.form.id}/responses?response=${r.id}`)}
              title={r.respondent ?? NO_NAME}
              detail={`${r.form.title} · ${formatRelative(r.createdAt)}`}
              end={<StageLabel stage={r.stage} className="shrink-0 text-xs text-muted-foreground" />}
            />
          ))}
        </Panel>
        <Panel title="Latest forms" href={path("/forms")} query={formList} empty={forms?.length === 0 ? "No forms yet." : null}>
          {forms?.slice(0, ROWS).map((f) => (
            <Row
              key={f.id}
              href={path(`/forms/${f.id}/edit`)}
              title={f.title}
              detail={`${f.responseCount.toLocaleString()} ${f.responseCount === 1 ? "response" : "responses"} · edited ${formatRelative(f.updatedAt)}`}
              end={<StatusBadge status={f.status} className="shrink-0" />}
            />
          ))}
        </Panel>
        {can("ADMIN") && (
          <div className="min-w-0 lg:col-span-2">
            <Panel title="Recent activity" href={path("/settings?tab=audit")} query={activity} empty={activity.data?.pages[0]?.entries.length === 0 ? "What your team does shows up here." : null}>
              {activity.data?.pages[0]?.entries.slice(0, ROWS).map((e) => (
                <AuditLine key={e.id} entry={e} className="px-4" />
              ))}
            </Panel>
          </div>
        )}
      </div>
      <TaskDialog editing={editing} onClose={() => setEditing(null)} />
    </div>
  )
}
