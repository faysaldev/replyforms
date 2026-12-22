import Link from "next/link"
import { Logo } from "@/components/app/logo"
import { ThemeToggle } from "@/components/app/theme-toggle"
import { tagline } from "@/lib/brand"

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-svh lg:grid-cols-[1fr_minmax(0,0.9fr)]">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <header className="flex items-center justify-between">
          <Link href="/" className="inline-flex">
            <Logo />
          </Link>
          <ThemeToggle />
        </header>
        <main className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-sm">{children}</div>
        </main>
        <p className="text-center text-xs text-muted-foreground">© ReplyForms</p>
      </div>
      <aside
        aria-hidden
        className="hidden bg-[#fff8f4] bg-[url('/brand/hills.webp')] bg-size-[auto_78%] bg-bottom-left bg-no-repeat px-[5vw] pt-[16vh] lg:block dark:bg-ink dark:bg-[url('/brand/hills-night.webp')]"
      >
        <p className="max-w-[8em] text-[clamp(3rem,5vw,6rem)] leading-[1.01] font-semibold tracking-[-.065em]">{tagline}</p>
      </aside>
    </div>
  )
}
