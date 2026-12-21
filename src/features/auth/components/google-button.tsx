"use client"

import { Button } from "@/components/ui/button"
import { FieldSeparator } from "@/components/ui/field"
import { apiUrl } from "@/lib/api/client"
import { useProviders } from "../api"

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-4">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.8Z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3a7.2 7.2 0 0 1-10.8-3.8h-4v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1A7.2 7.2 0 0 1 12 4.8Z" />
    </svg>
  )
}

/** Renders only when the API has Google sign-in configured. Full-page navigation, not fetch. */
export function GoogleButton({ next }: { next: string }) {
  const { data } = useProviders()
  if (!data?.google) return null
  return (
    <>
      <Button variant="outline" className="w-full" asChild>
        <a href={apiUrl(`/auth/google?next=${encodeURIComponent(next)}`)}>
          <GoogleIcon />
          Continue with Google
        </a>
      </Button>
      <FieldSeparator className="my-2">or</FieldSeparator>
    </>
  )
}
