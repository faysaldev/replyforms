import { describe, expect, it, vi } from "vitest"
import { emptyDefinition } from "@/features/builder/lib/definition"
import type { FormDefinition } from "@/features/forms/types"
import { addField, addPage, removePage, renamePage, updateField } from "../lib/definition"
import { createBuilderStore, currentPageId, isDirty } from "../store"

const empty: FormDefinition = emptyDefinition("p1")

describe("builder store", () => {
  it("tracks dirtiness and supports undo / redo", () => {
    const store = createBuilderStore(empty, 3, "2026-01-01T00:00:00Z")
    const s = () => store.getState()
    expect(isDirty(s())).toBe(false)

    s().apply((d) => addField(d, { id: "a", type: "email", label: "Email" }, { pageId: "p1" }), { select: "a" })
    expect(s().selectedId).toBe("a")
    expect(isDirty(s())).toBe(true)
    expect(s().save.status).toBe("dirty")

    s().undo()
    expect(s().def).toEqual(empty)
    expect(s().selectedId).toBeNull() // selection of a field that no longer exists is cleared
    s().redo()
    expect(Object.keys(s().def.fields)).toEqual(["a"])
  })

  it("coalesces rapid edits of one input into a single undo step", () => {
    vi.useFakeTimers()
    const store = createBuilderStore(empty, 0, "")
    const s = () => store.getState()
    s().apply((d) => addField(d, { id: "a", type: "short_text", label: "" }, { pageId: "p1" }))
    for (const label of ["N", "Na", "Nam", "Name"]) {
      s().apply((d) => updateField(d, "a", { label }), { coalesceKey: "a.label" })
      vi.advanceTimersByTime(100)
    }
    expect(s().past).toHaveLength(2) // add + one typing burst
    s().undo()
    expect(s().def.fields.a!.label).toBe("")
    vi.useRealTimers()
  })

  it("clears publish issues for a field when it is edited, and reset marks everything saved", () => {
    const store = createBuilderStore(empty, 0, "")
    const s = () => store.getState()
    s().apply((d) => addField(d, { id: "a", type: "short_text", label: "" }, { pageId: "p1" }))
    s().setIssues({ a: ["Question text is required"], form: ["x"] })
    s().apply((d) => updateField(d, "a", { label: "Hi" }), { touches: "a" })
    expect(s().issues).toEqual({ form: ["x"] })

    s().reset(empty, 9, "2026-01-02T00:00:00Z")
    expect(isDirty(s())).toBe(false)
    expect(s().save).toMatchObject({ status: "saved", revision: 9 })
    expect(s().past).toEqual([])
  })

  it("makes a new page the current one, even though a field on the old page was selected", () => {
    const store = createBuilderStore(empty, 0, "")
    const s = () => store.getState()
    s().apply((d) => addField(d, { id: "a", type: "short_text", label: "A" }, { pageId: "p1" }), { select: "a" })
    expect(currentPageId(s())).toBe("p1")

    const { def, pageId } = addPage(s().def, currentPageId(s()))
    s().apply(() => def, { select: null, page: pageId, added: pageId })
    expect(s().selectedId).toBeNull()
    expect(currentPageId(s())).toBe(pageId)

    // Picking a field moves to its page; clicking away stays there.
    s().select("a")
    expect(currentPageId(s())).toBe("p1")
    s().select(null)
    expect(currentPageId(s())).toBe("p1")

    // A page that no longer exists falls back to the last one.
    s().focusPage(pageId)
    s().apply((d) => removePage(d, pageId))
    expect(currentPageId(s())).toBe("p1")
  })

  it("doesn't count leaving a page title as it was as an edit", () => {
    const store = createBuilderStore(empty, 0, "")
    store.getState().apply((d) => renamePage(d, "p1", ""))
    expect(isDirty(store.getState())).toBe(false)
    store.getState().apply((d) => renamePage(d, "p1", "About you"))
    expect(isDirty(store.getState())).toBe(true)
  })
})
