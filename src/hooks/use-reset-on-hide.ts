import { useLayoutEffect, useRef } from "react"

/**
 * Next keeps the last pages alive (hidden) and brings them back with everything typed into
 * them. For passwords that is wrong: this runs `reset` when the page is left.
 */
export function useResetOnHide(reset: () => void) {
  const latest = useRef(reset)
  useLayoutEffect(() => {
    latest.current = reset
  })
  useLayoutEffect(() => () => latest.current(), [])
}
