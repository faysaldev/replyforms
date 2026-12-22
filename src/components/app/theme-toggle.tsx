"use client"

import { Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"

export function ThemeToggle() {
  const { setTheme, resolvedTheme } = useTheme()
  return (
    <button
      type="button"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
    >
      <Moon className="size-5 dark:hidden" aria-hidden />
      <span className="sr-only dark:hidden">Use dark mode</span>
      <Sun className="hidden size-5 dark:block" aria-hidden />
      <span className="sr-only hidden dark:block">Use light mode</span>
    </button>
  )
}
