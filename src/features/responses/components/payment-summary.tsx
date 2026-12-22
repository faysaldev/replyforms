import { CreditCardIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { money } from "@/features/logic/answer-text"
import { formatDateTime } from "@/lib/format"
import type { Submission } from "../types"

const STATUS = { pending: ["Not paid yet", "outline"], paid: ["Paid", "secondary"], expired: ["Not paid", "outline"], refunded: ["Refunded", "destructive"] } as const

export function PaymentSummary({ payment: p }: { payment: NonNullable<Submission["payment"]> }) {
  const [label, variant] = STATUS[p.status]
  return (
    <section aria-label="Payment" className="flex items-start gap-3 rounded-lg border p-3 text-sm">
      <CreditCardIcon className="mt-0.5 size-4 text-muted-foreground" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{money(p.amount, p.currency)}</p>
        <p className="text-xs break-all text-muted-foreground">
          {[p.paidAt && formatDateTime(p.paidAt), p.test && "Test payment, no real money", p.reference && `Stripe: ${p.reference}`].filter(Boolean).join(" · ")}
        </p>
      </div>
      <Badge variant={variant}>{label}</Badge>
    </section>
  )
}
