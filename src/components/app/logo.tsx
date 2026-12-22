import Image from "next/image"
import { cn } from "@/lib/utils"

export function LogoMark({ className }: { className?: string }) {
  return (
    <Image unoptimized src="/brand/symbol.svg" width={32} height={32} alt="" className={cn("inline-block size-8 shrink-0", className)} />
  )
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex w-40 items-center", className)}>
      <Image unoptimized src="/brand/logo.svg" width={1454} height={256} alt="ReplyForms" className="h-auto w-full dark:hidden" />
      <Image
        unoptimized
        src="/brand/logo-dark.svg"
        width={1454}
        height={256}
        alt="ReplyForms"
        className="hidden h-auto w-full dark:block"
      />
    </span>
  )
}

export function FormCredit() {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs">
      <LogoMark className="size-5" />
      Made with ReplyForms
    </span>
  )
}
