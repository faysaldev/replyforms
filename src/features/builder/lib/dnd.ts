import { closestCenter, pointerWithin, type CollisionDetection } from "@dnd-kit/core"
import type { FieldType } from "@/features/forms/types"

export type DragData = { kind: "palette"; type: FieldType } | { kind: "field"; fieldId: string; pageId: string }
export type DropData = { kind: "field"; fieldId: string; pageId: string } | { kind: "page"; pageId: string }

export const paletteDragId = (type: FieldType) => `palette:${type}`
export const pageDropId = (pageId: string) => `page:${pageId}`

/**
 * Fields win over the page area they sit in. Between fields, snap to the closest field of
 * that page; on an empty page, the page itself. Keyboard drags have no pointer, so they
 * fall back to closestCenter.
 */
export const builderCollision: CollisionDetection = (args) => {
  const within = pointerWithin(args)
  const field = within.find((c) => (args.droppableContainers.find((d) => d.id === c.id)?.data.current as DropData | undefined)?.kind === "field")
  if (field) return [field]
  const page = within.find((c) => String(c.id).startsWith("page:"))
  if (page) {
    const pageId = String(page.id).slice("page:".length)
    const inPage = args.droppableContainers.filter((d) => {
      const data = d.data.current as DropData | undefined
      return data?.kind === "field" && data.pageId === pageId
    })
    const closest = inPage.length ? closestCenter({ ...args, droppableContainers: inPage }) : []
    return closest.length ? closest : [page]
  }
  return closestCenter(args)
}
