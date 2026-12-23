"use client"

import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent, type DragMoveEvent, type DragStartEvent } from "@dnd-kit/core"
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable"
import { useParams } from "next/navigation"
import { useCallback, useMemo, useState } from "react"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useForm } from "@/features/forms/api"
import { FormAccessDialog } from "@/features/folders/components/form-access-dialog"
import type { FieldType, Form } from "@/features/forms/types"
import { useWorkspace } from "@/features/workspaces/context"
import { useMediaQuery } from "@/hooks/use-media-query"
import { useStoredState } from "@/hooks/use-stored-state"
import { BuilderContext, type BuilderContextValue, type DropIndicator } from "../context"
import { FIELD_REGISTRY, createField, fieldTitle } from "../fields/registry"
import { useAutosave } from "../hooks/use-autosave"
import { useBuilderShortcuts } from "../hooks/use-builder-shortcuts"
import { addField, addPage, locate, moveField, type Position } from "../lib/definition"
import { builderCollision, type DragData, type DropData } from "../lib/dnd"
import { readFlag, sharedKey, writeFlag } from "../lib/first-steps"
import { pushRecent } from "../lib/recent"
import { scrollToElement } from "@/lib/motion"
import { BuilderStoreContext, createBuilderStore, currentPageId, useBuilder, useBuilderStoreApi } from "../store"
import { BuilderCanvas } from "./builder-canvas"
import { BuilderHeader } from "./builder-header"
import { ElementPalette } from "./element-palette"
import { FieldInspector } from "./field-inspector"
import { FormDetailsDialog } from "./form-details-dialog"
import { FirstSteps } from "./first-steps"
import { FormOutline } from "./form-outline"
import { PageNavigator } from "./page-navigator"
import { PreviewDialog } from "./preview-dialog"
import { SaveStatusBar } from "./save-status-bar"
import { DesignDialog } from "./design-dialog"
import { IntegrationsDialog } from "@/features/integrations/components/integrations-dialog"
import { LanguagesDialog } from "./languages-dialog"
import { LogicDialog } from "./logic-dialog"
import { ShareDialog } from "./share-dialog"
import { VersionsDialog } from "./versions-dialog"

/** /w/[workspace]/forms/[formId]/edit */
export function BuilderView() {
  const { formId } = useParams<{ formId: string }>()
  const query = useForm(formId)

  // Forms that cannot be opened are handled around every form page (FormRoleScope).
  if (!query.data) return <BuilderSkeleton />
  // key: a different form gets a fresh store.
  return <BuilderRoot key={query.data.id} initial={query.data} />
}

function BuilderRoot({ initial }: { initial: Form }) {
  const [store] = useState(() => createBuilderStore(initial.schema, initial.revision, initial.updatedAt))
  return (
    <BuilderStoreContext.Provider value={store}>
      <BuilderWorkspace formId={initial.id} />
    </BuilderStoreContext.Provider>
  )
}

function BuilderWorkspace({ formId }: { formId: string }) {
  const { user, can } = useWorkspace()
  const form = useForm(formId).data!
  const store = useBuilderStoreApi()
  const selectedId = useBuilder((s) => s.selectedId)

  const readOnlyReason = !can("EDITOR") ? "View only: you need editor access to change this form." : form.status === "ARCHIVED" ? "Archived: unarchive this form to edit it." : null
  const readOnly = readOnlyReason !== null
  const flush = useAutosave(formId, user, !readOnly)
  useBuilderShortcuts({ onSave: () => void flush(), enabled: !readOnly })

  const [dialog, setDialog] = useState<"preview" | "versions" | "details" | "share" | "logic" | "languages" | "design" | "integrations" | "access" | null>(() =>
    typeof window !== "undefined" && new URLSearchParams(window.location.search).has("integrations") ? "integrations" : null,
  )
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [shared, setShared] = useState(() => readFlag(sharedKey(formId)))
  const openShare = () => {
    setDialog("share")
    if (form.status !== "PUBLISHED") return // nothing to share yet
    writeFlag(sharedKey(formId))
    setShared(true)
  }
  const wide = useMediaQuery("(min-width: 1280px)") // inspector as a side panel
  const desktop = useMediaQuery("(min-width: 1024px)") // palette as a side panel

  /** Side panels the person folded away, on this browser. */
  const [folded, setFolded] = useStoredState("ff:builder-folded", { left: false, right: false })
  const toggle = (side: "left" | "right") => setFolded((f) => ({ ...f, [side]: !f[side] }))

  // ── inserting ────────────────────────────────────────────────
  const insertField = useCallback(
    (type: FieldType, at?: Position) => {
      pushRecent(type)
      const field = createField(type)
      store.getState().apply(
        (def) => {
          let position = at
          if (!position) {
            // Default: below the selected field, else at the end of the current page.
            const sel = store.getState().selectedId
            const where = sel ? locate(def, sel) : null
            position = { pageId: currentPageId(store.getState()), index: where ? where.index + 1 : undefined }
          }
          return addField(def, field, position)
        },
        { select: field.id, added: field.id },
      )
      requestAnimationFrame(() => scrollToElement(`field-${field.id}`, "nearest"))
    },
    [store],
  )

  const insertPage = useCallback(() => {
    // The new page becomes the current one, so the next clicked field lands on it.
    const { def, pageId } = addPage(store.getState().def, currentPageId(store.getState()))
    store.getState().apply(() => def, { select: null, page: pageId, added: pageId })
    requestAnimationFrame(() => scrollToElement(`page-${pageId}`))
  }, [store])

  // ── drag and drop ────────────────────────────────────────────
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), // clicks still add/select
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const [active, setActive] = useState<DragData | null>(null)
  const [indicator, setIndicator] = useState<DropIndicator>(null)

  const targetOf = (event: DragMoveEvent | DragEndEvent): DropIndicator => {
    const over = event.over
    if (!over) return null
    const data = over.data.current as DropData | undefined
    if (!data) return null
    if (data.kind === "page") return { pageId: data.pageId }
    const rect = event.active.rect.current.translated
    const after = rect ? rect.top + rect.height / 2 > over.rect.top + over.rect.height / 2 : false
    return { fieldId: data.fieldId, after }
  }

  const onDragStart = (e: DragStartEvent) => setActive((e.active.data.current as DragData) ?? null)
  const onDragMove = (e: DragMoveEvent) => {
    const next = targetOf(e)
    setIndicator((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next))
  }
  const onDragEnd = (e: DragEndEvent) => {
    const drag = e.active.data.current as DragData | undefined
    const drop = e.over?.data.current as DropData | undefined
    const target = targetOf(e)
    setActive(null)
    setIndicator(null)
    if (!drag || !drop || !target) return

    const def = store.getState().def
    let position: Position
    if ("pageId" in target) {
      position = { pageId: target.pageId }
    } else {
      const page = def.pages.find((p) => p.fieldIds.includes(target.fieldId))!
      const overIndex = page.fieldIds.indexOf(target.fieldId)
      const reorderInPage = drag.kind === "field" && drag.pageId === page.id
      // Same page: sortable semantics (take the over item's slot). Otherwise insert before/after it.
      position = { pageId: page.id, index: reorderInPage ? overIndex : overIndex + (target.after ? 1 : 0) }
    }

    if (drag.kind === "palette") insertField(drag.type, position)
    else if (!("fieldId" in target) || target.fieldId !== drag.fieldId) {
      store.getState().apply((d) => moveField(d, drag.fieldId, position), { select: drag.fieldId })
    }
  }

  const insertingDrag =
    active !== null &&
    (active.kind === "palette" ||
      (indicator !== null &&
        "fieldId" in indicator &&
        store
          .getState()
          .def.pages.find((p) => p.id === active.pageId)
          ?.fieldIds.includes(indicator.fieldId) === false) ||
      (indicator !== null && "pageId" in indicator && indicator.pageId !== active.pageId))

  const ctx = useMemo<BuilderContextValue>(
    () => ({ form, readOnly, readOnlyReason, flush, insertField, insertPage, dropIndicator: indicator, insertingDrag }),
    [form, readOnly, readOnlyReason, flush, insertField, insertPage, indicator, insertingDrag],
  )

  const leftPanel = (
    <Tabs defaultValue="elements" className="flex h-full min-h-0 flex-col gap-0">
      <PageNavigator onPick={() => setPaletteOpen(false)} />
      <TabsList variant="line" className="w-full shrink-0 justify-stretch rounded-none border-b px-2">
        <TabsTrigger value="elements">Elements</TabsTrigger>
        <TabsTrigger value="outline">My Form</TabsTrigger>
      </TabsList>
      <TabsContent value="elements" className="min-h-0 flex-1 overflow-y-auto p-3">
        <ElementPalette onAdded={() => setPaletteOpen(false)} />
      </TabsContent>
      <TabsContent value="outline" className="min-h-0 flex-1 overflow-y-auto p-3">
        <FormOutline onPick={() => setPaletteOpen(false)} onLogic={() => setDialog("logic")} />
      </TabsContent>
      <FirstSteps
        shared={shared}
        onOpen={(step) => {
          if (step === "logic" || step === "design") setDialog(step)
          else if (step === "share") openShare()
          else if (step === "publish") document.getElementById("publish-form")?.focus()
        }}
      />
    </Tabs>
  )

  return (
    <BuilderContext.Provider value={ctx}>
      <div className="flex h-full min-h-0 flex-col">
        <BuilderHeader
          left={!readOnly && desktop ? { open: !folded.left, toggle: () => toggle("left") } : undefined}
          right={wide ? { open: !folded.right, toggle: () => toggle("right") } : undefined}
          onPreview={() => setDialog("preview")}
          onVersions={() => setDialog("versions")}
          onAccess={() => setDialog("access")}
          onDetails={() => setDialog("details")}
          onShare={openShare}
          onLogic={() => setDialog("logic")}
          onLanguages={() => setDialog("languages")}
          onDesign={() => setDialog("design")}
          onIntegrations={() => setDialog("integrations")}
        />

        <DndContext
          sensors={sensors}
          collisionDetection={builderCollision}
          onDragStart={onDragStart}
          onDragMove={onDragMove}
          onDragEnd={onDragEnd}
          onDragCancel={() => (setActive(null), setIndicator(null))}
        >
          <div className="flex min-h-0 flex-1">
            {!readOnly && desktop && !folded.left && (
              <aside className="flex w-72 shrink-0 flex-col border-r" aria-label="Form elements">
                {leftPanel}
              </aside>
            )}

            <main className="min-w-0 flex-1" aria-label="Form canvas">
              <BuilderCanvas onOpenPalette={desktop ? undefined : () => setPaletteOpen(true)} />
            </main>

            {wide && selectedId && !folded.right && (
              <aside className="w-80 shrink-0 overflow-y-auto border-l" aria-label="Field settings">
                <FieldInspector onClose={() => store.getState().select(null)} />
              </aside>
            )}
          </div>

          <DragOverlay dropAnimation={null}>{active && <DragPreview drag={active} />}</DragOverlay>
        </DndContext>

        <SaveStatusBar onOpenPalette={desktop ? undefined : () => setPaletteOpen(true)} />
      </div>

      {/* Small screens: palette and inspector become sheets. */}
      {!desktop && !readOnly && (
        <Sheet open={paletteOpen} onOpenChange={setPaletteOpen}>
          <SheetContent side="left" className="w-80 p-0 pt-10">
            <SheetHeader className="sr-only">
              <SheetTitle>Add a field</SheetTitle>
              <SheetDescription>Pick a field type to add to the form.</SheetDescription>
            </SheetHeader>
            {leftPanel}
          </SheetContent>
        </Sheet>
      )}
      {!wide && (
        <Sheet open={selectedId !== null} onOpenChange={(open) => !open && store.getState().select(null)}>
          <SheetContent side="right" className="w-[min(22rem,100vw)] overflow-y-auto p-0 [&>button.absolute]:hidden">
            <SheetHeader className="sr-only">
              <SheetTitle>Field settings</SheetTitle>
              <SheetDescription>Edit the selected field.</SheetDescription>
            </SheetHeader>
            <FieldInspector onClose={() => store.getState().select(null)} />
          </SheetContent>
        </Sheet>
      )}

      <FormAccessDialog formId={formId} title={form.title} open={dialog === "access"} onOpenChange={(o) => setDialog(o ? "access" : null)} />
      <PreviewDialog open={dialog === "preview"} onOpenChange={(o) => setDialog(o ? "preview" : null)} />
      <VersionsDialog open={dialog === "versions"} onOpenChange={(o) => setDialog(o ? "versions" : null)} />
      <FormDetailsDialog open={dialog === "details"} onOpenChange={(o) => setDialog(o ? "details" : null)} />
      <ShareDialog open={dialog === "share"} onOpenChange={(o) => setDialog(o ? "share" : null)} />
      <LogicDialog open={dialog === "logic"} onOpenChange={(o) => setDialog(o ? "logic" : null)} />
      <LanguagesDialog open={dialog === "languages"} onOpenChange={(o) => setDialog(o ? "languages" : null)} />
      <DesignDialog open={dialog === "design"} onOpenChange={(o) => setDialog(o ? "design" : null)} />
      <FormIntegrations formId={formId} readOnly={readOnly} open={dialog === "integrations"} onOpenChange={(o) => setDialog(o ? "integrations" : null)} />
    </BuilderContext.Provider>
  )
}

/** Reads the form here, so typing in the builder doesn't render the whole page again. */
function FormIntegrations(props: Omit<React.ComponentProps<typeof IntegrationsDialog>, "def">) {
  return <IntegrationsDialog def={useBuilder((s) => s.def)} {...props} />
}

function DragPreview({ drag }: { drag: DragData }) {
  const field = useBuilder((s) => (drag.kind === "field" ? s.def.fields[drag.fieldId] : undefined))
  const meta = FIELD_REGISTRY[drag.kind === "palette" ? drag.type : (field?.type ?? "short_text")]
  return (
    <div className="flex w-64 cursor-grabbing items-center gap-2.5 rounded-lg border bg-background px-3 py-2 text-sm font-medium shadow-lg">
      <meta.icon className="size-4 text-muted-foreground" />
      <span className="truncate">{drag.kind === "palette" ? meta.label : field ? fieldTitle(field) : meta.label}</span>
    </div>
  )
}

function BuilderSkeleton() {
  return (
    <div className="flex h-full flex-col" role="status" aria-label="Loading form">
      <div className="flex h-14 items-center gap-3 border-b px-4">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="ml-auto h-8 w-24" />
      </div>
      <div className="flex h-12 items-center justify-end gap-2 border-b px-4">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-7 w-20" />
        ))}
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="hidden w-72 border-r p-3 lg:block">
          <Skeleton className="h-8 w-full" />
        </div>
        <div className="flex-1 bg-muted/40 p-10">
          <Skeleton className="mx-auto h-64 max-w-2xl rounded-2xl" />
        </div>
      </div>
    </div>
  )
}
