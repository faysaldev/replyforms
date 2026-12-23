import { useEffect, useRef, useState, type RefObject } from "react"

/** What had the focus when a dialog opened. A menu item is gone by the time it closes, so then its menu's button. */
function opener(): HTMLElement | null {
  const active = document.activeElement
  if (!(active instanceof HTMLElement) || active === document.body) return null
  const menu = active.closest('[role="menu"]')
  if (!menu) return active
  const button = document.getElementById(menu.getAttribute("aria-labelledby") ?? "")
  // A submenu is opened by an item of the menu around it.
  const outer = button?.closest('[role="menu"]')
  return outer ? document.getElementById(outer.getAttribute("aria-labelledby") ?? "") : button
}

/** Goes inside the dialog: it exists exactly as long as the dialog is open. */
export function RememberOpener({ intoRef }: { intoRef: RefObject<HTMLElement | null> }) {
  // While rendering, before anything inside can take the focus.
  const [element] = useState(opener)
  useEffect(() => {
    intoRef.current = element
  }, [intoRef, element])
  return null
}

/**
 * Radix gives the focus back to a dialog's trigger only. Dialogs opened in another way (a
 * toolbar, a menu, a row) return it to whatever opened them with this.
 */
export function useReturnFocus(onCloseAutoFocus?: (event: Event) => void) {
  const element = useRef<HTMLElement | null>(null)
  return {
    element,
    onCloseAutoFocus: (event: Event) => {
      onCloseAutoFocus?.(event)
      if (event.defaultPrevented || !element.current?.isConnected) return
      event.preventDefault()
      element.current.focus()
    },
  }
}
