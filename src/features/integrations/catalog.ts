import { CalendarDaysIcon, SheetIcon, WebhookIcon, type LucideIcon } from "lucide-react"
import type { IntegrationType } from "./api"

export interface TextInput {
  /** The server's name for it, e.g. "config.baseId". */
  path: "url" | "secret" | "config.databaseId" | "config.baseId" | "config.table" | "config.audienceId" | "config.instanceUrl" | "config.clientId"
  label: string
  placeholder: string
  /** Hidden while typing, and never shown again. */
  secret?: boolean
}

/** A contact field of the other service. The first one is required. */
export interface MappingTarget {
  id: string
  label: string
}

export interface Service {
  name: string
  /** What happens with a new response. */
  blurb: string
  /** An icon, or a letter on the service's colour. */
  icon?: LucideIcon
  color?: string
  group: "Your team" | "Contacts" | "Tables and calendars" | "Connect anything"
  /** How to get what the inputs ask for. */
  steps: string[]
  inputs: TextInput[]
  targets?: MappingTarget[]
}

const catchHook = (name: string, step: string): Pick<Service, "steps" | "inputs"> => ({
  steps: [step, "Paste its link here and save.", "Use “Send test” in the menu, so the questions of this form appear there."],
  inputs: [{ path: "url", label: `${name} webhook link`, placeholder: "https://" }],
})

export const SERVICES: Record<IntegrationType, Service> = {
  slack: {
    name: "Slack",
    blurb: "Posts new responses in a channel",
    color: "#611f69",
    group: "Your team",
    steps: [
      "Open api.slack.com/apps and create an app “From scratch” in your workspace.",
      "Under “Incoming Webhooks”, turn them on and add one for your channel.",
      "Copy the webhook URL and paste it here.",
    ],
    inputs: [{ path: "secret", label: "Webhook URL", placeholder: "https://hooks.slack.com/services/…", secret: true }],
  },
  discord: {
    name: "Discord",
    blurb: "Posts new responses in a channel",
    color: "#5865f2",
    group: "Your team",
    steps: ["In Discord, open the channel's settings.", "Go to “Integrations”, then “Webhooks”, and create one.", "Copy the webhook URL and paste it here."],
    inputs: [{ path: "secret", label: "Webhook URL", placeholder: "https://discord.com/api/webhooks/…", secret: true }],
  },
  mailchimp: {
    name: "Mailchimp",
    blurb: "Adds people to an audience",
    color: "#8a6d00",
    group: "Contacts",
    steps: [
      "In Mailchimp, open “Account & billing”, then “Extras”, “API keys” and create a key.",
      "The audience ID is under “Audience”, “Settings”, “Audience name and defaults”.",
    ],
    inputs: [
      { path: "secret", label: "API key", placeholder: "…-us21", secret: true },
      { path: "config.audienceId", label: "Audience ID", placeholder: "e.g. 4f1a2b3c5d" },
    ],
    targets: [
      { id: "email", label: "Email address" },
      { id: "FNAME", label: "First name" },
      { id: "LNAME", label: "Last name" },
      { id: "PHONE", label: "Phone number" },
    ],
  },
  hubspot: {
    name: "HubSpot",
    blurb: "Creates or updates a contact",
    color: "#c2452d",
    group: "Contacts",
    steps: [
      "In HubSpot, open “Settings”, “Integrations”, “Private apps” and create an app.",
      "Allow it to read and write contacts (crm.objects.contacts).",
      "Copy its access token and paste it here.",
    ],
    inputs: [{ path: "secret", label: "Access token", placeholder: "pat-…", secret: true }],
    targets: [
      { id: "email", label: "Email address" },
      { id: "firstname", label: "First name" },
      { id: "lastname", label: "Last name" },
      { id: "phone", label: "Phone number" },
      { id: "company", label: "Company" },
    ],
  },
  salesforce: {
    name: "Salesforce",
    blurb: "Creates a lead",
    color: "#0176d3",
    group: "Contacts",
    steps: [
      "In Salesforce Setup, create a connected app with the “client credentials” flow and the “api” scope.",
      "Choose a user it runs as.",
      "Copy its consumer key and secret. Your Salesforce plan must include API access.",
    ],
    inputs: [
      { path: "config.instanceUrl", label: "My Domain link", placeholder: "https://yourcompany.my.salesforce.com" },
      { path: "config.clientId", label: "Consumer key", placeholder: "3MVG9…" },
      { path: "secret", label: "Consumer secret", placeholder: "", secret: true },
    ],
    targets: [
      { id: "LastName", label: "Last name" },
      { id: "FirstName", label: "First name" },
      { id: "Company", label: "Company" },
      { id: "Email", label: "Email address" },
      { id: "Phone", label: "Phone number" },
    ],
  },
  google_sheets: {
    name: "Google Sheets",
    blurb: "Adds a row for every response",
    icon: SheetIcon,
    group: "Tables and calendars",
    steps: ["Sign in with Google. ReplyForms creates a spreadsheet in your Drive and can only open files it created itself."],
    inputs: [],
  },
  google_calendar: {
    name: "Google Calendar",
    blurb: "Adds appointments, and hides times you're busy",
    icon: CalendarDaysIcon,
    group: "Tables and calendars",
    steps: ["For forms with an Appointment question. Sign in with Google: bookings appear in your main calendar, and times when you're busy can't be booked."],
    inputs: [],
  },
  notion: {
    name: "Notion",
    blurb: "Adds a page to a database",
    color: "#37352f",
    group: "Tables and calendars",
    steps: [
      "Open notion.so/my-integrations, create an integration and copy its token.",
      "In your database, open the ••• menu, “Connections”, and add the integration.",
      "Properties with the same name as a question are filled in; all answers are also written on the page.",
    ],
    inputs: [
      { path: "secret", label: "Integration token", placeholder: "ntn_…", secret: true },
      { path: "config.databaseId", label: "Link of the database", placeholder: "https://www.notion.so/…" },
    ],
  },
  airtable: {
    name: "Airtable",
    blurb: "Adds a record to a table",
    color: "#1b61c9",
    group: "Tables and calendars",
    steps: [
      "Open airtable.com/create/tokens and create a token for your base.",
      "Give it the scopes data.records:write and schema.bases:read.",
      "Name the table's fields exactly like your questions: those are filled in.",
    ],
    inputs: [
      { path: "secret", label: "Personal access token", placeholder: "pat…", secret: true },
      { path: "config.baseId", label: "Link of the base", placeholder: "https://airtable.com/app…" },
      { path: "config.table", label: "Table name", placeholder: "e.g. Leads" },
    ],
  },
  zapier: {
    name: "Zapier",
    blurb: "Starts a Zap",
    color: "#c93b00",
    group: "Connect anything",
    ...catchHook("Zapier", "In Zapier, start a Zap with “Webhooks by Zapier” and the event “Catch Hook”."),
  },
  make: {
    name: "Make",
    blurb: "Starts a scenario",
    color: "#6d00cc",
    group: "Connect anything",
    ...catchHook("Make", "In Make, start a scenario with “Webhooks” and “Custom webhook”."),
  },
  n8n: {
    name: "n8n",
    blurb: "Starts a workflow",
    color: "#c2255c",
    group: "Connect anything",
    ...catchHook("n8n", "In n8n, start a workflow with the “Webhook” node, method POST, and copy its production link."),
  },
  webhook: {
    name: "Webhook",
    blurb: "Sends JSON to your own server",
    icon: WebhookIcon,
    group: "Connect anything",
    steps: ["Each new response is sent as signed JSON, so you can check that it came from ReplyForms."],
    inputs: [{ path: "url", label: "URL", placeholder: "https://example.com/webhooks/replyforms" }],
  },
}

export const GROUPS = ["Your team", "Contacts", "Tables and calendars", "Connect anything"] as const
export const integrationName = (i: { type: IntegrationType; name: string | null }) => i.name || SERVICES[i.type].name
/** Slack and Discord show a text written by the user; the others need the answers themselves. */
export const takesMessage = (type: IntegrationType) => type === "slack" || type === "discord"
