import { CalendarIcon, CheckSquareIcon, MailIcon, PhoneIcon, type LucideIcon } from "lucide-react"
import type { TaskType } from "./api"

export const TASK_TYPES: { id: TaskType; label: string; icon: LucideIcon }[] = [
  { id: "todo", label: "To do", icon: CheckSquareIcon },
  { id: "call", label: "Call", icon: PhoneIcon },
  { id: "email", label: "Email", icon: MailIcon },
  { id: "meeting", label: "Meeting", icon: CalendarIcon },
]
export const taskTypeOf = (id: TaskType) => TASK_TYPES.find((t) => t.id === id)!
