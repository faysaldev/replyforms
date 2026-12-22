import type { FieldOption } from "@/features/forms/types"
import { newId } from "./ids"

const MAX_LABEL = 200
const isPlaceholder = (o: FieldOption) => /^Option \d+$/.test(o.label)

/** Clipboard text → one label per non-empty line. */
export const pastedLines = (text: string) => text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)

/**
 * Pastes a list into option `index`. The first line goes where the text cursor is (replacing the
 * selection), the rest become new options below it. Untouched "Option 2"-style placeholders make way.
 */
export function pasteOptions(options: FieldOption[], index: number, lines: string[], selection: { start: number; end: number }): FieldOption[] {
  const [first = "", ...rest] = lines
  return options.flatMap((option, i) => {
    if (i !== index) return isPlaceholder(option) ? [] : [option]
    const label = isPlaceholder(option) ? first : option.label.slice(0, selection.start) + first + option.label.slice(selection.end)
    return [{ ...option, label: label.slice(0, MAX_LABEL) }, ...rest.map((l) => ({ id: newId(), label: l.slice(0, MAX_LABEL) }))]
  })
}
