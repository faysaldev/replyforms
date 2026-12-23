import { textParts } from "@/features/logic/piping"

/**
 * The editable box of a text with inserted answers. In the text an answer is `{{id}}`; in the
 * box it is a chip with the question's name. These functions translate between the two.
 * Positions are always positions in the text, never in the DOM.
 */

/** Room for the cursor next to a chip where there is no text. Never part of the text. */
const GAP = "\u200B"

/** The text a box (or a piece of one) stands for. */
export function readTokens(root: Node): string {
  let out = ""
  const visit = (node: Node) => {
    if (node instanceof Text) out += node.data.replaceAll(GAP, "")
    else if (node instanceof HTMLElement && node.dataset.token) out += node.dataset.token
    else if (node instanceof HTMLBRElement) {
      if (!node.dataset.end && node.nextSibling) out += "\n" // a last <br> only gives the line its height
    } else node.childNodes.forEach(visit)
  }
  root.childNodes.forEach(visit)
  return out.replaceAll("\u00A0", " ")
}

/** Draws a text. `nameOf` null = that question is gone. */
export function paintTokens(box: HTMLElement, text: string, nameOf: (id: string) => string | null): void {
  const nodes: Node[] = []
  const gap = () => nodes.push(document.createTextNode(GAP))
  const parts = textParts(text)
  parts.forEach((part, i) => {
    if (typeof part === "string") return void nodes.push(document.createTextNode(part))
    if (typeof parts[i - 1] !== "string") gap()
    const name = nameOf(part.id)
    const chip = document.createElement("span")
    chip.contentEditable = "false"
    chip.dataset.token = part.raw
    if (name === null) chip.dataset.missing = "true"
    chip.textContent = `${name ?? "Removed question"}${part.fallback ? ` (or “${part.fallback}”)` : ""}`
    nodes.push(chip)
    if (i === parts.length - 1) gap()
  })
  if (text.endsWith("\n")) {
    const end = document.createElement("br")
    end.dataset.end = "true"
    nodes.push(end)
  }
  box.replaceChildren(...nodes)
}

/** Where the selection is in the text; null when it is somewhere else. */
export function selectionIn(box: HTMLElement): [number, number] | null {
  const selection = window.getSelection()
  if (!selection?.rangeCount) return null
  const range = selection.getRangeAt(0)
  if (!box.contains(range.startContainer) || !box.contains(range.endContainer)) return null
  const until = (node: Node, offset: number) => {
    const before = document.createRange()
    before.selectNodeContents(box)
    before.setEnd(node, offset)
    // A line break that ends the piece still counts: only the box's own last one doesn't.
    const piece = before.cloneContents()
    piece.append(document.createTextNode(""))
    return readTokens(piece).length
  }
  return [until(range.startContainer, range.startOffset), until(range.endContainer, range.endOffset)]
}

/** Puts the cursor at a position in the text of a freshly painted box. */
export function placeCursor(box: HTMLElement, at: number): void {
  const range = document.createRange()
  range.selectNodeContents(box)
  range.collapse(false)
  let left = at
  for (const node of box.childNodes) {
    const length = node instanceof Text ? node.data.replaceAll(GAP, "").length : node instanceof HTMLElement ? (node.dataset.token?.length ?? 0) : 0
    if (node instanceof Text && left <= length) {
      range.setStart(node, node.data === GAP ? 1 : left)
      range.collapse(true)
      break
    }
    left -= length
  }
  const selection = window.getSelection()
  selection?.removeAllRanges()
  selection?.addRange(range)
}
