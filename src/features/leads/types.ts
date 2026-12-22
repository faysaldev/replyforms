import type { components } from "@/lib/api/schema"

type S = components["schemas"]
export type Lead = S["Lead"]
export type LeadDetail = S["LeadDetail"]
export type LeadEvent = S["LeadEvent"]
export type LeadStage = Lead["stage"]

export const LEAD_STAGES: { id: LeadStage; label: string; dot: string }[] = [
  { id: "NEW", label: "New", dot: "bg-sky-500" },
  { id: "CONTACTED", label: "Contacted", dot: "bg-indigo-500" },
  { id: "QUALIFIED", label: "Qualified", dot: "bg-violet-500" },
  { id: "PROPOSAL", label: "Proposal", dot: "bg-amber-500" },
  { id: "WON", label: "Won", dot: "bg-emerald-500" },
  { id: "LOST", label: "Lost", dot: "bg-zinc-400" },
]
export const leadStageOf = (id: string) => LEAD_STAGES.find((s) => s.id === id) ?? LEAD_STAGES[0]!

export interface LeadFilters {
  q?: string
  stage?: LeadStage
  tag?: string
  owner?: string
}

export const leadName = (l: Pick<Lead, "name" | "email" | "phone">) => l.name || l.email || l.phone || "Unnamed contact"
