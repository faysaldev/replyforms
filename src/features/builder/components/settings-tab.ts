import { useEffect } from "react"

export type TabId = "details" | "responses" | "emails" | "access" | "sharing" | "data" | "approval" | "payment"
export interface TabProps {
  onDirty: (tab: TabId, dirty: boolean) => void
}

/** Tells the dialog about unsaved edits: they get a dot on the tab and a question before closing. */
export function useReportDirty(tab: TabId, dirty: boolean, onDirty: TabProps["onDirty"]) {
  useEffect(() => onDirty(tab, dirty), [tab, dirty, onDirty])
}
