import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { scopedCss } from "./custom-css"
import { usesDefaultColors, pageBackground, readableOn, themeVars, type ThemeTokens } from "./theme"

/**
 * Page + card for a themed form (live page, embed, builder preview). Server-safe: no hooks,
 * so /f and /embed render the theme in the initial HTML (no flash of the default colours).
 */
export function ThemedFormFrame({
  theme,
  logoUrl,
  customCss,
  footer,
  embedded = false,
  className,
  children,
}: {
  theme: Partial<ThemeTokens> | null | undefined
  logoUrl?: string | null
  /** The owner's CSS: checked again here and limited to this form. */
  customCss?: string | null
  footer?: ReactNode
  embedded?: boolean
  className?: string
  children: ReactNode
}) {
  const bg = pageBackground(theme)
  const adaptive = usesDefaultColors(theme)
  const css = scopedCss(customCss)
  return (
    <div
      className={cn("rf-form flex flex-col items-center", embedded ? "p-0" : "min-h-svh px-4 py-8 md:py-14", className)}
      style={{
        backgroundColor: embedded ? "transparent" : adaptive ? "var(--rf-form-bg)" : bg,
        color: adaptive ? "var(--rf-form-text)" : readableOn(bg),
      }}
    >
      {css && <style dangerouslySetInnerHTML={{ __html: css }} />}
      <main
        style={themeVars(theme)}
        className={cn(
          "rf-card w-full max-w-2xl bg-[var(--card)] p-6 md:p-10",
          embedded ? "" : "rounded-[calc(var(--radius)*1.6)] border shadow-sm",
        )}
      >
        {logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- remote, signed, short-lived URL; next/image would need a loader
          <img src={logoUrl} alt="" className="rf-logo mb-6 h-12 w-auto max-w-[200px] object-contain" />
        )}
        {children}
      </main>
      {footer}
    </div>
  )
}
