"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useState } from "react"
import { useDebounced } from "./use-debounced"

export type SetParams = (updates: Record<string, string | null | undefined>) => void

/** Filters live in the address, so any view can be shared as a link. Empty values are removed. */
export function useUrlParams() {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const setParams = useCallback<SetParams>(
    (updates) => {
      const next = new URLSearchParams(params)
      for (const [k, v] of Object.entries(updates)) {
        if (v) next.set(k, v)
        else next.delete(k)
      }
      const qs = next.toString()
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    },
    [params, pathname, router],
  )
  return { params, setParams }
}

/** A search box whose text ends up in `?q=` once typing pauses. */
export function useUrlSearch({ params, setParams }: ReturnType<typeof useUrlParams>) {
  const urlQuery = params.get("q") ?? ""
  const [search, setSearch] = useState(urlQuery)
  const q = useDebounced(search.trim(), 300)
  useEffect(() => {
    if (urlQuery !== q) setParams({ q })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only react to the debounced search
  }, [q])
  return { search, setSearch, q }
}
