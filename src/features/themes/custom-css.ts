/**
 * Custom CSS for a form. Copy of replyforms-server forms.css.ts. It is scoped to the form when rendered (see scopedCss)
 * and may only restyle: anything that loads something, or could escape the scope or the
 * <style> tag, is refused with a message rather than silently removed.
 */
const FORBIDDEN: [RegExp, string][] = [
  [/</, "Custom CSS can't contain “<”"],
  [/\\/, "Custom CSS can't contain “\\”. Type the character itself instead"],
  [/@import|@charset|@namespace/i, "Custom CSS can't import other files"],
  [/@(font-face|keyframes|-webkit-keyframes|property|layer|scope|container-name)/i, "Only style rules, @media and @supports can be used"],
  [/(url|src|image|image-set|-webkit-image-set|cross-fade|element|paint)\s*\(/i, "Custom CSS can't load images or files. Upload a logo instead"],
  [/https?:|\/\/|data:|javascript:/i, "Custom CSS can't contain links"],
  [/expression\s*\(|behaviou?r\s*:|-moz-binding/i, "Custom CSS can't run code"],
]

/** The first problem, or null when the CSS is safe to use. */
export function cssProblem(css: string): string | null {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, " ")
  if (bare.includes("/*") || bare.includes("*/")) return "A comment is not closed"
  for (const [pattern, message] of FORBIDDEN) if (pattern.test(bare)) return message

  // Balanced braces outside strings: a stray “}” would close the wrapper that scopes the CSS.
  let depth = 0
  let quote: string | null = null
  for (const char of bare) {
    if (quote) {
      if (char === "\n") return "A quote is not closed"
      if (char === quote) quote = null
    } else if (char === '"' || char === "'") quote = char
    else if (char === "{") depth += 1
    else if (char === "}" && --depth < 0) return "There is a “}” too many"
  }
  if (quote) return "A quote is not closed"
  return depth > 0 ? "A “}” is missing" : null
}

/**
 * Confined to the form with @scope: whatever the selectors say, nothing outside `.rf-form`
 * can match. Returns "" for CSS that isn't allowed (the server refuses to save it too).
 */
export const scopedCss = (css: string | null | undefined) => (css?.trim() && !cssProblem(css) ? `@scope (.rf-form) {\n${css}\n}` : "")
