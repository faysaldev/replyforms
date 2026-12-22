import { cn } from "@/lib/utils"
import type { IntegrationType } from "../api"
import { SERVICES } from "../catalog"

/** The service's icon, or its first letter on its own colour. */
export function ServiceIcon({ type, className }: { type: IntegrationType; className?: string }) {
  const { icon: Icon, color, name } = SERVICES[type]
  return (
    <span
      aria-hidden
      className={cn("grid size-8 shrink-0 place-items-center rounded-lg text-sm font-semibold", Icon ? "border bg-background text-foreground" : "text-white", className)}
      style={Icon ? undefined : { backgroundColor: color }}
    >
      {Icon ? <Icon className="size-4" /> : name[0]}
    </span>
  )
}
