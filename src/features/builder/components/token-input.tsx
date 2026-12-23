"use client"

import { BracesIcon } from "lucide-react"
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, type ClipboardEvent, type Ref } from "react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import type { FormDefinition } from "@/features/forms/types"
import { pipedIds, textParts, tokenName } from "@/features/logic/piping"
import { cn } from "@/lib/utils"
import { FIELD_REGISTRY, fieldTitle } from "../fields/registry"
import { orderedFields } from "../lib/definition"
import { paintTokens, placeCursor, readTokens, selectionIn } from "../lib/token-text"

export interface TextToken {
  id: string
  label: string
}

/** What a text may insert: answers given before it, calculations and, at the end, the quiz score. */
export function textTokens(def: FormDefinition, { before, atEnd = false }: { before?: string; atEnd?: boolean }): TextToken[] {
  const fields = orderedFields(def)
  const until = before === undefined ? fields.length : fields.findIndex((f) => f.id === before)
  return [
    ...fields.slice(0, Math.max(0, until)).flatMap((f) => (FIELD_REGISTRY[f.type].input && f.type !== "signature" ? [{ id: f.id, label: fieldTitle(f, def) }] : [])),
    ...def.variables.map((v) => ({ id: v.id, label: v.name.trim() || "Untitled calculation" })),
    ...(atEnd && def.quiz.enabled
      ? [
          { id: "score", label: "Quiz score" },
          { id: "percent", label: "Quiz score in %" },
        ]
      : []),
    { id: "form", label: "Form title" },
  ]
}

export interface TokenBox {
  /** Puts an answer where the cursor is, or was. */
  insert: (id: string) => void
  focus: () => void
}

interface TokenTextareaProps {
  ref?: Ref<TokenBox>
  /** A <label htmlFor> with this id names the box. */
  id?: string
  def: Pick<FormDefinition, "fields" | "variables">
  tokens: TextToken[]
  value: string
  onChange: (value: string) => void
  onBlur?: () => void
  disabled?: boolean
  placeholder?: string
  maxLength?: number
  /** Height to start with, in lines. */
  rows?: number
  /** Enter does nothing, pasted lines are joined. */
  singleLine?: boolean
  /** Leaves out the insert button, when the page has its own. */
  noMenu?: boolean
  className?: string
  lang?: string
  dir?: "ltr" | "rtl"
  "aria-label"?: string
  "aria-invalid"?: boolean
}

interface Step {
  text: string
  cursor: number
}

/** Edits this close together are undone together. */
const TYPING_MS = 700

/**
 * A text box in which inserted answers are chips with the question's name. The stored text has
 * them as {{id}}, but nobody has to see that. A chip is added, crossed and deleted as one piece.
 */
export function TokenTextarea({
  ref,
  id,
  def,
  tokens,
  value,
  onChange,
  onBlur,
  disabled = false,
  placeholder,
  maxLength = Infinity,
  rows = 1,
  singleLine = false,
  noMenu = false,
  className,
  ...rest
}: TokenTextareaProps) {
  const box = useRef<HTMLDivElement>(null)
  /** What the box shows. */
  const shown = useRef<string>(undefined)
  /** Where the cursor was: opening the menu moves the focus away. */
  const cursor = useRef<[number, number] | null>(null)
  const steps = useRef<{ undo: Step[]; redo: Step[]; at: number }>({ undo: [], redo: [], at: 0 })
  const names = useRef<(id: string) => string | null>(() => null)
  const change = useRef(onChange)
  // Chips follow when a question they stand for is renamed.
  const nameKey = pipedIds(value)
    .map((x) => tokenName(def, x))
    .join("\u0000")

  useLayoutEffect(() => {
    names.current = (x) => tokenName(def, x)
    change.current = onChange
  })

  useLayoutEffect(() => {
    const el = box.current!
    if (shown.current === value && !el.querySelector("[data-token]")) return
    // While typing the box is already right, and painting it would move the cursor.
    if (shown.current === value && document.activeElement === el) return
    if (shown.current !== value) steps.current = { undo: [], redo: [], at: 0 }
    shown.current = value
    paintTokens(el, value, (x) => names.current(x))
    if (document.activeElement === el) placeCursor(el, value.length)
  }, [value, nameKey])

  const remember = (now: number) => {
    const s = steps.current
    if (now - s.at > TYPING_MS) s.undo.push({ text: shown.current ?? "", cursor: cursor.current?.[1] ?? 0 })
    if (s.undo.length > 100) s.undo.shift()
    s.redo = []
    s.at = now
  }
  const show = ({ text, cursor: at }: Step) => {
    const el = box.current!
    shown.current = text
    cursor.current = [at, at]
    paintTokens(el, text, (x) => names.current(x))
    el.focus()
    placeCursor(el, at)
    change.current(text)
  }
  /** Every change that isn't plain typing goes through the text. */
  const splice = (from: number, to: number, added: string) => {
    const text = shown.current ?? ""
    const room = maxLength - (text.length - (to - from))
    // Never half a token.
    const fits = added.length <= room ? added : /^\{\{[^{}]*\}\}$/.test(added) ? "" : added.slice(0, Math.max(0, room))
    if (!fits && from === to) return
    steps.current.at = 0
    remember(Date.now())
    steps.current.at = 0
    show({ text: text.slice(0, from) + fits + text.slice(to), cursor: from + fits.length })
  }
  const travel = (back: boolean) => {
    const { undo, redo } = steps.current
    const step = (back ? undo : redo).pop()
    if (!step) return
    ;(back ? redo : undo).push({ text: shown.current ?? "", cursor: cursor.current?.[1] ?? 0 })
    steps.current.at = 0
    show(step)
  }
  const insert = (token: string) => {
    const end = value.length
    const [from, to] = cursor.current ?? [end, end]
    splice(Math.min(from, end), Math.min(to, end), `{{${token}}}`)
  }

  const beforeInput = (e: InputEvent) => {
    const el = box.current!
    const at = selectionIn(el)
    if (!at) return
    cursor.current = at
    const [from, to] = at
    const text = shown.current ?? ""
    const take = (run: () => void) => (e.preventDefault(), run())
    const type = e.inputType
    if (type === "historyUndo" || type === "historyRedo") return take(() => travel(type === "historyUndo"))
    if (type === "insertParagraph" || type === "insertLineBreak") return take(() => !singleLine && splice(from, to, "\n"))
    if (type === "insertFromPaste" || type === "insertFromDrop") {
      const pasted = (e.dataTransfer?.getData("text/plain") ?? "").replace(/\r\n?/g, "\n")
      return take(() => splice(from, to, singleLine ? pasted.replace(/\s*\n\s*/g, " ") : pasted))
    }
    if (type.startsWith("format")) return e.preventDefault()
    if (type.startsWith("delete")) {
      if (from !== to) return take(() => splice(from, to, ""))
      const sides = textParts(type.endsWith("Forward") ? text.slice(from) : text.slice(0, from))
      const next = type.endsWith("Forward") ? sides[0] : sides.at(-1)
      if (next && typeof next !== "string") return take(() => (type.endsWith("Forward") ? splice(from, from + next.raw.length, "") : splice(from - next.raw.length, from, "")))
      return
    }
    // Chips in the selection go as a whole, and a full box takes no more.
    if (type === "insertText" && e.data !== null) {
      if (from !== to) return take(() => splice(from, to, e.data!))
      if (text.length + e.data.length > maxLength) e.preventDefault()
    }
  }
  const before = useRef(beforeInput)
  useLayoutEffect(() => {
    before.current = beforeInput
  })

  useEffect(() => {
    const el = box.current!
    // React's own onBeforeInput is a different, older event.
    const onBefore = (e: InputEvent) => before.current(e)
    el.addEventListener("beforeinput", onBefore)
    // <label for> only works for real form controls: do what the browser would.
    const label = id ? [...document.querySelectorAll("label")].find((l) => l.htmlFor === id) : undefined
    const focus = () => el.focus()
    if (label) {
      label.id ||= `${id}-label`
      el.setAttribute("aria-labelledby", label.id)
      label.addEventListener("click", focus)
    }
    return () => {
      el.removeEventListener("beforeinput", onBefore)
      label?.removeEventListener("click", focus)
    }
  }, [id])

  useImperativeHandle(ref, () => ({ insert, focus: () => box.current?.focus() }))

  const copy = (e: ClipboardEvent, cut: boolean) => {
    const at = selectionIn(box.current!)
    if (!at || at[0] === at[1]) return
    e.preventDefault()
    e.clipboardData.setData("text/plain", (shown.current ?? "").slice(...at))
    if (cut && !disabled) splice(at[0], at[1], "")
  }

  return (
    <div className="relative">
      <div
        ref={box}
        id={id}
        role="textbox"
        aria-multiline={!singleLine}
        aria-disabled={disabled || undefined}
        aria-placeholder={placeholder}
        contentEditable={!disabled}
        suppressContentEditableWarning
        tabIndex={disabled ? -1 : 0}
        data-slot="textarea"
        data-placeholder={value === "" ? placeholder : undefined}
        style={{ minHeight: `calc(${rows} * 1.25rem + 1rem)` }}
        className={cn(
          "max-h-80 w-full cursor-text overflow-y-auto rounded-lg border border-input bg-transparent px-2.5 py-2 text-base/5 break-words whitespace-pre-wrap transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-disabled:cursor-not-allowed aria-disabled:bg-input/50 aria-disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm/5 dark:bg-input/30",
          "before:pointer-events-none before:float-left before:h-0 before:text-muted-foreground before:content-[attr(data-placeholder)]",
          "[&_[data-token]]:mx-px [&_[data-token]]:rounded [&_[data-token]]:bg-primary/10 [&_[data-token]]:px-1 [&_[data-token]]:font-medium [&_[data-token]]:text-primary",
          "[&_[data-missing]]:bg-destructive/10 [&_[data-missing]]:text-destructive [&_[data-missing]]:line-through",
          !disabled && !noMenu && "pr-9",
          className,
        )}
        onInput={() => {
          const el = box.current!
          const text = readTokens(el)
          remember(Date.now())
          shown.current = text
          cursor.current = selectionIn(el)
          if (!text) el.replaceChildren() // what browsers leave behind would hide the placeholder
          onChange(text)
        }}
        onKeyDown={(e) => {
          if (!(e.metaKey || e.ctrlKey) || e.altKey) return
          const key = e.key.toLowerCase()
          if (key !== "z" && key !== "y") return
          e.preventDefault()
          travel(key === "z" && !e.shiftKey)
        }}
        onSelect={() => {
          cursor.current = selectionIn(box.current!) ?? cursor.current
        }}
        onCopy={(e) => copy(e, false)}
        onCut={(e) => copy(e, true)}
        onBlur={() => {
          // A token typed by hand becomes a chip too.
          paintTokens(box.current!, shown.current ?? "", (x) => names.current(x))
          onBlur?.()
        }}
        {...rest}
      />
      {!disabled && !noMenu && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" size="icon-xs" className="absolute top-1.5 right-1.5" aria-label="Insert an answer" title="Insert an answer">
              <BracesIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="max-h-72 w-64 overflow-y-auto" onCloseAutoFocus={(e) => e.preventDefault()}>
            <DropdownMenuLabel className="text-xs text-muted-foreground">Insert here</DropdownMenuLabel>
            {tokens.map((t) => (
              // Once the menu is gone, which gives the focus back to the page.
              <DropdownMenuItem key={t.id} onSelect={() => setTimeout(() => insert(t.id))}>
                <span className="truncate">{t.label}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  )
}
