"use client"

import { createContext, useContext } from "react"
import type { FormField } from "@/features/forms/types"
import type { components } from "@/lib/api/schema"

export interface SlotSource {
  /** Keeps the free times of different forms apart in the cache. */
  scope: string
  /** Free times between two days (YYYY-MM-DD, in the form's time zone). */
  load: (field: FormField, from: string, to: string) => Promise<components["schemas"]["AppointmentSlots"]>
}

/** Present on the live form and in the builder's preview; elsewhere appointments are only drawn. */
export const SlotsContext = createContext<SlotSource | null>(null)
export const useSlotSource = () => useContext(SlotsContext)
