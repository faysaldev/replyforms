"use client"

import { CheckCircle2Icon, InfoIcon, XCircleIcon } from "lucide-react"
import { useParams, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import { FullPageLoader } from "@/components/app/full-page-loader"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { errorMessage } from "@/lib/api/errors"
import { formatDateTime } from "@/lib/format"
import { useApprovalLink, useDecideByLink, type ApprovalLink } from "../api"
import { DecisionForm } from "./decision-form"

/** Why there is nothing (more) to answer. */
function outcome({ decision, status }: ApprovalLink): { icon: typeof InfoIcon; text: string } {
  if (decision === "approved") return { icon: CheckCircle2Icon, text: "You approved this. Thank you." }
  if (decision === "rejected") return { icon: XCircleIcon, text: "You rejected this. Thank you." }
  if (status === "cancelled") return { icon: InfoIcon, text: "This approval was stopped. Your answer isn't needed." }
  return { icon: InfoIcon, text: "Someone else has already answered. Your answer isn't needed." }
}

/** /approve/[requestId]?token=…: opened from an email, without an account. */
export function ApprovalLinkView() {
  const { requestId } = useParams<{ requestId: string }>()
  const token = useSearchParams().get("token") ?? ""
  const link = useApprovalLink(requestId, token)
  const decide = useDecideByLink(requestId, token)
  if (link.isPending) return <FullPageLoader />

  const r = link.data
  const over = r && !r.canDecide ? outcome(r) : null
  return (
    <main className="mx-auto flex min-h-svh max-w-2xl flex-col justify-center gap-4 p-4 py-10">
      <Card>
        {!r ? (
          <CardHeader>
            <CardTitle>
              <h1>This link doesn&apos;t work</h1>
            </CardTitle>
            <CardDescription>{errorMessage(link.error)}</CardDescription>
          </CardHeader>
        ) : (
          <>
            <CardHeader>
              <CardDescription>
                {r.workspaceName} · {r.stepName}
              </CardDescription>
              <CardTitle>
                <h1 className="text-xl break-words">{r.formTitle}</h1>
              </CardTitle>
              <CardDescription>Received {formatDateTime(r.submittedAt)}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-6">
              {r.answers.length > 0 ? (
                <dl className="flex flex-col gap-4">
                  {r.answers.map((a, i) => (
                    <div key={i}>
                      <dt className="text-xs font-medium text-muted-foreground">{a.label}</dt>
                      <dd className="text-sm break-words whitespace-pre-line">{a.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="text-sm text-muted-foreground">There are no answers that can be shown here.</p>
              )}
              <div className="border-t pt-5">
                {over ? (
                  <p role="status" className="flex items-center gap-2 text-sm font-medium">
                    <over.icon className="size-5 shrink-0" aria-hidden /> {over.text}
                  </p>
                ) : (
                  <DecisionForm
                    pending={decide.isPending ? decide.variables.decision : null}
                    onDecide={(decision, comment) => decide.mutate({ decision, comment }, { onError: (e) => toast.error(errorMessage(e)) })}
                  />
                )}
              </div>
            </CardContent>
          </>
        )}
      </Card>
    </main>
  )
}
