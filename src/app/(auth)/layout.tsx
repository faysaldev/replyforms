import Link from "next/link"
import { Logo } from "@/components/app/logo"

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-svh lg:grid-cols-[1fr_minmax(0,0.9fr)]">
      <div className="flex flex-col px-4 py-6 sm:px-10">
        <Link href="/" className="w-fit">
          <Logo />
        </Link>
        <main className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-sm">{children}</div>
        </main>
        <p className="text-center text-xs text-muted-foreground">© FormForge</p>
      </div>
      <aside className="relative hidden overflow-hidden bg-muted lg:block" aria-hidden>
        <div className="absolute inset-0 bg-linear-to-br from-orange-100 via-rose-50 to-fuchsia-100 dark:from-orange-950/40 dark:via-rose-950/30 dark:to-fuchsia-950/40" />
        <div className="relative flex h-full flex-col justify-end gap-6 p-12">
          <div className="max-w-md space-y-3 rounded-2xl border bg-background/80 p-6 shadow-sm backdrop-blur">
            <p className="text-sm font-medium">From form to follow-up</p>
            <p className="text-2xl font-semibold tracking-tight">
              Build forms, collect responses, and turn every submission into a lead your team can act on.
            </p>
            <ul className="grid gap-1.5 text-sm text-muted-foreground">
              <li>• Drag-and-drop builder with logic</li>
              <li>• Shareable links and embeds</li>
              <li>• Analytics, CSV export and lead pipeline</li>
            </ul>
          </div>
        </div>
      </aside>
    </div>
  )
}
