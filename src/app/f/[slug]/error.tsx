"use client"

import { ErrorScreen } from "@/components/app/error-screen"

export default function PublicFormError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorScreen error={error} retry={retry} title="This form didn't load properly" description="Try again. Answers you already typed are usually kept on this device." className="min-h-svh" />
}
