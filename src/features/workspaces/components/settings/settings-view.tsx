"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"
import type { ComponentType } from "react"
import { PageHeader } from "@/components/app/page-header"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AuditSettings } from "@/features/audit/components/audit-settings"
import { DomainSettings } from "@/features/domains/components/domain-settings"
import { PaymentSettings } from "@/features/payments/components/payment-settings"
import { SsoSettings } from "@/features/sso/components/sso-settings"
import { useWorkspace } from "../../context"
import { BrandSettings } from "./brand-settings"
import { DeveloperSettings } from "./developer-settings"
import { EmailSettings } from "./email-settings"
import { GeneralSettings } from "./general-settings"
import { MembersSettings } from "./members-settings"
import { PrivacySettings } from "./privacy-settings"

const TABS: { id: string; label: string; Panel: ComponentType; admin?: boolean }[] = [
  { id: "general", label: "General", Panel: GeneralSettings },
  { id: "members", label: "Members", Panel: MembersSettings },
  { id: "brand", label: "Brand", Panel: BrandSettings },
  { id: "email", label: "Email", Panel: EmailSettings, admin: true },
  { id: "domains", label: "Domains", Panel: DomainSettings },
  { id: "payments", label: "Payments", Panel: PaymentSettings, admin: true },
  { id: "sso", label: "Sign-in", Panel: SsoSettings, admin: true },
  { id: "developers", label: "API keys", Panel: DeveloperSettings, admin: true },
  { id: "privacy", label: "Privacy", Panel: PrivacySettings, admin: true },
  { id: "audit", label: "Audit log", Panel: AuditSettings, admin: true },
]

export function SettingsView() {
  const { can } = useWorkspace()
  const router = useRouter()
  const pathname = usePathname()
  const param = useSearchParams().get("tab")
  const tabs = TABS.filter((t) => !t.admin || can("ADMIN"))
  const tab = tabs.find((t) => t.id === param) ?? tabs[0]!

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <PageHeader title="Workspace settings" description="Your workspace, its members, brand, emails, domains and data." />
      <Tabs value={tab.id} onValueChange={(value) => router.replace(`${pathname}?tab=${value}`, { scroll: false })}>
        <TabsList className="h-auto max-w-full flex-wrap justify-start gap-0.5 group-data-horizontal/tabs:h-auto *:h-7 *:flex-none">
          {tabs.map((t) => (
            <TabsTrigger key={t.id} value={t.id}>
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {tabs.map(({ id, Panel }) => (
          <TabsContent key={id} value={id} className="mt-4">
            <Panel />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  )
}
