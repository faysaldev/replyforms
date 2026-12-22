import type { Ref } from "react"
import type { FormField } from "@/features/forms/types"

export interface ControlProps {
  field: FormField
  /** id of the main input, for <label htmlFor>. */
  id: string
  value?: unknown
  onChange?: (value: unknown) => void
  onBlur?: () => void
  /** Builder canvas: render faithfully but inert. */
  disabled?: boolean
  invalid?: boolean
  /** react-hook-form's ref, so validation can focus the first invalid control. */
  controlRef?: Ref<HTMLElement>
}
