import { useEffect, useState } from "react"

/** State that this browser remembers. Only for parts that render after sign-in, never in the server's HTML. */
export function useStoredState<T>(key: string, initial: T) {
  const [state, setState] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(key)
      return saved === null ? initial : (JSON.parse(saved) as T)
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(state))
    } catch {
      /* private mode: just not remembered */
    }
  }, [key, state])
  return [state, setState] as const
}
