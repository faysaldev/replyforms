import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { STATUS_LABEL, type FormStatus } from "../types"

const STYLE: Record<FormStatus, string> = {
  DRAFT: "bg-muted text-muted-foreground",
  PUBLISHED: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  CLOSED: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  ARCHIVED: "bg-muted text-muted-foreground",
}

export function StatusBadge({ status, className }: { status: FormStatus; className?: string }) {
  return (
    <Badge variant="secondary" className={cn("gap-1.5 font-medium", STYLE[status], className)}>
      {status === "PUBLISHED" && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {STATUS_LABEL[status]}
    </Badge>
  )
}
