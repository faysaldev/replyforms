import {
  AlignLeftIcon,
  ArrowDownWideNarrowIcon,
  AtSignIcon,
  BanknoteIcon,
  CalendarClockIcon,
  CalendarIcon,
  CircleDotIcon,
  ClockIcon,
  EyeOffIcon,
  GaugeIcon,
  Grid3x3Icon,
  HashIcon,
  ImagesIcon,
  MapPinIcon,
  Heading1Icon,
  LinkIcon,
  ListChecksIcon,
  ListIcon,
  MinusIcon,
  PhoneIcon,
  ShoppingCartIcon,
  SignatureIcon,
  ThumbsUpIcon,
  SquareCheckIcon,
  SquareCheckBigIcon,
  StarIcon,
  TextCursorInputIcon,
  TextIcon,
  UploadIcon,
  type LucideIcon,
} from "lucide-react"
import type { FieldType, FormDefinition, FormField, LeadMapping } from "@/features/forms/types"
import { newAppointment } from "@/features/logic/appointment"
import { plainLabel } from "@/features/logic/piping"
import { newId } from "../lib/ids"

export type FieldGroup = "Basic fields" | "Choices" | "Rating & scale" | "Date & time" | "Uploads, money & signing" | "Layout" | "Advanced"

export interface FieldMeta {
  type: FieldType
  label: string
  icon: LucideIcon
  group: FieldGroup
  /** Collects an answer (layout blocks don't). */
  input: boolean
  /** Seconds an average respondent needs; drives "Time to complete". */
  seconds: number
  /** Initial config for a freshly added field. */
  create: () => Omit<FormField, "id" | "type">
}

const options = (...labels: string[]) => labels.map((label) => ({ id: newId(), label }))

/** Single source of truth for field types on the client (labels follow the Tally / screenshot naming). */
export const FIELD_REGISTRY: Record<FieldType, FieldMeta> = {
  short_text: { type: "short_text", label: "Short Answer", icon: TextCursorInputIcon, group: "Basic fields", input: true, seconds: 10, create: () => ({ label: "", placeholder: "" }) },
  long_text: { type: "long_text", label: "Long Answer", icon: AlignLeftIcon, group: "Basic fields", input: true, seconds: 45, create: () => ({ label: "" }) },
  email: { type: "email", label: "Email", icon: AtSignIcon, group: "Basic fields", input: true, seconds: 8, create: () => ({ label: "Email address", placeholder: "name@example.com" }) },
  phone: { type: "phone", label: "Phone Number", icon: PhoneIcon, group: "Basic fields", input: true, seconds: 10, create: () => ({ label: "Phone number" }) },
  address: { type: "address", label: "Address", icon: MapPinIcon, group: "Basic fields", input: true, seconds: 25, create: () => ({ label: "Address" }) },
  number: { type: "number", label: "Number", icon: HashIcon, group: "Basic fields", input: true, seconds: 6, create: () => ({ label: "" }) },
  url: { type: "url", label: "Website", icon: LinkIcon, group: "Basic fields", input: true, seconds: 10, create: () => ({ label: "Website", placeholder: "https://" }) },
  single_choice: { type: "single_choice", label: "Single Response", icon: CircleDotIcon, group: "Choices", input: true, seconds: 6, create: () => ({ label: "", options: options("Option 1", "Option 2", "Option 3") }) },
  multi_choice: { type: "multi_choice", label: "Multi Response", icon: SquareCheckBigIcon, group: "Choices", input: true, seconds: 10, create: () => ({ label: "", options: options("Option 1", "Option 2", "Option 3") }) },
  dropdown: { type: "dropdown", label: "Dropdown", icon: ListIcon, group: "Choices", input: true, seconds: 6, create: () => ({ label: "", options: options("Option 1", "Option 2", "Option 3") }) },
  multi_select: { type: "multi_select", label: "Multi Select", icon: ListChecksIcon, group: "Choices", input: true, seconds: 10, create: () => ({ label: "", options: options("Option 1", "Option 2", "Option 3") }) },
  picture_choice: { type: "picture_choice", label: "Picture Choice", icon: ImagesIcon, group: "Choices", input: true, seconds: 8, create: () => ({ label: "", options: options("Option 1", "Option 2", "Option 3") }) },
  consent: { type: "consent", label: "Checkbox", icon: SquareCheckIcon, group: "Choices", input: true, seconds: 3, create: () => ({ label: "I agree to the terms and conditions", required: true }) },
  rating: { type: "rating", label: "Rating", icon: StarIcon, group: "Rating & scale", input: true, seconds: 4, create: () => ({ label: "", validation: { max: 5 } }) },
  scale: { type: "scale", label: "Linear Scale", icon: GaugeIcon, group: "Rating & scale", input: true, seconds: 4, create: () => ({ label: "", validation: { min: 1, max: 10 } }) },
  nps: { type: "nps", label: "Net Promoter Score", icon: ThumbsUpIcon, group: "Rating & scale", input: true, seconds: 5, create: () => ({ label: "How likely are you to recommend us to a friend?", minLabel: "Not likely", maxLabel: "Very likely" }) },
  matrix: { type: "matrix", label: "Matrix", icon: Grid3x3Icon, group: "Rating & scale", input: true, seconds: 20, create: () => ({ label: "", rows: options("Row 1", "Row 2", "Row 3"), options: options("Poor", "Good", "Excellent") }) },
  ranking: { type: "ranking", label: "Ranking", icon: ArrowDownWideNarrowIcon, group: "Rating & scale", input: true, seconds: 15, create: () => ({ label: "", options: options("Option 1", "Option 2", "Option 3") }) },
  date: { type: "date", label: "Date", icon: CalendarIcon, group: "Date & time", input: true, seconds: 8, create: () => ({ label: "" }) },
  time: { type: "time", label: "Time", icon: ClockIcon, group: "Date & time", input: true, seconds: 6, create: () => ({ label: "" }) },
  appointment: { type: "appointment", label: "Appointment", icon: CalendarClockIcon, group: "Date & time", input: true, seconds: 20, create: () => ({ label: "Choose a time", required: true, appointment: newAppointment() }) },
  file_upload: { type: "file_upload", label: "File Upload", icon: UploadIcon, group: "Uploads, money & signing", input: true, seconds: 30, create: () => ({ label: "", validation: { maxFileMB: 10, maxFiles: 1 } }) },
  currency: { type: "currency", label: "Currency", icon: BanknoteIcon, group: "Uploads, money & signing", input: true, seconds: 8, create: () => ({ label: "", currency: "USD" }) },
  product_list: { type: "product_list", label: "Product List", icon: ShoppingCartIcon, group: "Uploads, money & signing", input: true, seconds: 15, create: () => ({ label: "", currency: "USD", options: options("Product 1", "Product 2").map((o) => ({ ...o, value: 10 })) }) },
  signature: { type: "signature", label: "Signature", icon: SignatureIcon, group: "Uploads, money & signing", input: true, seconds: 12, create: () => ({ label: "Signature", required: true }) },
  heading: { type: "heading", label: "Heading", icon: Heading1Icon, group: "Layout", input: false, seconds: 0, create: () => ({ label: "Section title" }) },
  text_block: { type: "text_block", label: "Text Block", icon: TextIcon, group: "Layout", input: false, seconds: 0, create: () => ({ label: "", description: "Add some context for this section." }) },
  divider: { type: "divider", label: "Divider", icon: MinusIcon, group: "Layout", input: false, seconds: 0, create: () => ({ label: "" }) },
  hidden: { type: "hidden", label: "Hidden Field", icon: EyeOffIcon, group: "Advanced", input: true, seconds: 0, create: () => ({ label: "utm_source" }) },
}

export const FIELD_GROUPS: FieldGroup[] = ["Basic fields", "Choices", "Rating & scale", "Date & time", "Uploads, money & signing", "Layout", "Advanced"]

/** The six quick-add cards on the empty canvas (as in the design). */
export const QUICK_ADD: FieldType[] = ["text_block", "single_choice", "rating", "phone", "short_text", "file_upload"]

export const CHOICE_TYPES = new Set<FieldType>(["single_choice", "multi_choice", "dropdown", "multi_select", "picture_choice", "ranking", "matrix", "product_list"])
/** Questions that can be filled from the link (server: PREFILLABLE_TYPES). */
export const PREFILLABLE_TYPES = new Set<FieldType>([
  "short_text", "long_text", "email", "phone", "number", "currency", "url", "single_choice", "multi_choice", "dropdown",
  "multi_select", "picture_choice", "rating", "scale", "nps", "date", "time",
])
/** Questions a quiz can mark by itself (server: GRADABLE_TYPES). */
export const GRADABLE_TYPES = new Set<FieldType>(["single_choice", "dropdown", "multi_choice", "multi_select", "picture_choice", "short_text", "number"])
export const TEXT_TYPES = new Set<FieldType>(["short_text", "long_text", "email", "phone", "url"])
export const PLACEHOLDER_TYPES = new Set<FieldType>(["short_text", "long_text", "email", "phone", "url", "number", "currency", "dropdown"])

export const LEAD_MAPPABLE: Record<LeadMapping, FieldType[]> = {
  name: ["short_text"],
  email: ["email", "short_text"],
  phone: ["phone", "short_text"],
  company: ["short_text"],
}

export function createField(type: FieldType): FormField {
  return { id: newId(), type, ...FIELD_REGISTRY[type].create() }
}

export const CURRENCIES = ["USD", "EUR", "GBP", "INR", "BDT", "CAD", "AUD", "JPY", "AED", "SGD"]

/** A question's name in lists and menus. Inserted answers show as [Question]. */
export function fieldTitle(field: FormField, def?: Pick<FormDefinition, "fields" | "variables">): string {
  const text = field.label.trim() || (field.type === "text_block" ? (field.description?.trim().slice(0, 60) ?? "") : "")
  return (text && plainLabel(def ?? { fields: {}, variables: [] }, text).trim()) || `Untitled ${FIELD_REGISTRY[field.type].label.toLowerCase()}`
}
