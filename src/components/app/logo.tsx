import { cn } from "@/lib/utils"

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-linear-to-br from-orange-400 via-rose-500 to-fuchsia-600 text-sm font-semibold text-white shadow-sm",
        className,
      )}
    >
      F
    </span>
  )
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold tracking-tight", className)}>
      <LogoMark className="size-7" />
      FormForge
    </span>
  )
}
