"use client"

import { ErrorScreen } from "@/components/app/error-screen"

/** Inside the workspace layout, so the sidebar and header stay usable. */
export default function WorkspaceError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorScreen error={error} retry={retry} />
}
