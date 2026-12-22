"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"
import type { ComponentType } from "react"
import { PageHeader } from "@/components/app/page-header"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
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
  { id: "developers", label: "API keys", Panel: DeveloperSettings, admin: true },
  { id: "privacy", label: "Privacy", Panel: PrivacySettings, admin: true },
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
      <PageHeader title="Workspace settings" description="Your workspace, its members, brand, emails and data." />
      <Tabs value={tab.id} onValueChange={(value) => router.replace(`${pathname}?tab=${value}`, { scroll: false })}>
        <TabsList className="max-w-full justify-start overflow-x-auto overflow-y-hidden">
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
