import type { CSSProperties } from "react"
import type { BrandKit, FormTheme } from "@/features/forms/types"

export interface ThemeTokens {
  primaryColor: string
  backgroundColor: string
  cardColor: string
  fontFamily: "geist" | "system" | "serif" | "mono" | "rounded"
  radius: "none" | "small" | "medium" | "large"
}

export const DEFAULT_THEME: ThemeTokens = { primaryColor: "#FF5B25", backgroundColor: "#FFF8F4", cardColor: "#ffffff", fontFamily: "geist", radius: "medium" }

export const FONT_STACKS: Record<ThemeTokens["fontFamily"], { label: string; css: string }> = {
  geist: { label: "Geist", css: "var(--font-sans), ui-sans-serif, system-ui, sans-serif" },
  system: { label: "System", css: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" },
  serif: { label: "Serif", css: "ui-serif, Georgia, Cambria, 'Times New Roman', serif" },
  mono: { label: "Mono", css: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" },
  rounded: { label: "Rounded", css: "ui-rounded, 'SF Pro Rounded', 'Hiragino Maru Gothic ProN', system-ui, sans-serif" },
}

export const RADIUS: Record<ThemeTokens["radius"], { label: string; css: string }> = {
  none: { label: "Square", css: "0rem" },
  small: { label: "Small", css: "0.375rem" },
  medium: { label: "Medium", css: "0.625rem" },
  large: { label: "Large", css: "1rem" },
}

export const PRESETS: { name: string; theme: Pick<ThemeTokens, "primaryColor" | "backgroundColor" | "cardColor"> }[] = [
  { name: "ReplyForms", theme: { primaryColor: "#FF5B25", backgroundColor: "#FFF8F4", cardColor: "#ffffff" } },
  { name: "Ocean", theme: { primaryColor: "#1d4ed8", backgroundColor: "#e0f2fe", cardColor: "#ffffff" } },
  { name: "Forest", theme: { primaryColor: "#15803d", backgroundColor: "#ecfdf5", cardColor: "#ffffff" } },
  { name: "Sunset", theme: { primaryColor: "#ea580c", backgroundColor: "#fff7ed", cardColor: "#fffbf5" } },
  { name: "Midnight", theme: { primaryColor: "#a78bfa", backgroundColor: "#0b1020", cardColor: "#151a2e" } },
]

/** What respondents see: forms that follow the brand kit take its colours, font, corners and logo. */
export function effectiveTheme(theme: FormTheme, kit: BrandKit | null | undefined): FormTheme {
  return theme.useBrandKit && kit ? { ...theme, ...kit } : theme
}

/** WCAG relative luminance of a #rrggbb colour (0 = black, 1 = white). */
export function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16)
  const channel = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
}

/** Black or white text, whichever contrasts more with `hex`. */
export const readableOn = (hex: string) => (luminance(hex) > 0.179 ? "#0a0a0a" : "#fafafa")

const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v)

// Only the default palette follows the surrounding app theme. Authored palettes stay fixed.
export function usesDefaultColors(theme: Partial<ThemeTokens> | null | undefined) {
  const t = { ...DEFAULT_THEME, ...theme }
  return (
    t.primaryColor === DEFAULT_THEME.primaryColor &&
    t.backgroundColor === DEFAULT_THEME.backgroundColor &&
    t.cardColor === DEFAULT_THEME.cardColor
  )
}

/**
 * CSS variables that re-skin every shadcn component inside the form: text colour follows
 * the card colour, borders/muted text are mixed from it, so any palette stays legible.
 */
export function themeVars(input: Partial<ThemeTokens> | null | undefined): CSSProperties {
  const t = { ...DEFAULT_THEME, ...input }
  const baseCard = isHex(t.cardColor) ? t.cardColor : DEFAULT_THEME.cardColor
  const primary = isHex(t.primaryColor) ? t.primaryColor : DEFAULT_THEME.primaryColor
  const adaptive = usesDefaultColors(t)
  const card = adaptive ? "var(--rf-form-card)" : baseCard
  const fg = adaptive ? "var(--rf-form-text)" : readableOn(baseCard)
  const mix = (pct: number) => `color-mix(in oklab, ${fg} ${pct}%, ${card})`
  return {
    "--background": card,
    "--foreground": fg,
    "--card": card,
    "--card-foreground": fg,
    "--popover": card,
    "--popover-foreground": fg,
    "--primary": primary,
    "--cta": primary,
    "--cta-text": readableOn(primary),
    "--primary-foreground": readableOn(primary),
    "--secondary": mix(8),
    "--secondary-foreground": fg,
    "--muted": mix(6),
    "--muted-foreground": mix(62),
    "--accent": mix(8),
    "--accent-foreground": fg,
    "--border": mix(16),
    "--input": mix(20),
    "--ring": primary,
    "--radius": RADIUS[t.radius]?.css ?? RADIUS.medium.css,
    fontFamily: FONT_STACKS[t.fontFamily]?.css ?? FONT_STACKS.geist.css,
    color: fg,
  } as CSSProperties
}

export const pageBackground = (input: Partial<ThemeTokens> | null | undefined) => {
  const bg = input?.backgroundColor
  return isHex(bg) ? bg : DEFAULT_THEME.backgroundColor
}
