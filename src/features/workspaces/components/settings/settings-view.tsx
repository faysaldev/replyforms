"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { PageHeader } from "@/components/app/page-header"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { BrandSettings } from "./brand-settings"
import { GeneralSettings } from "./general-settings"
import { MembersSettings } from "./members-settings"

const TABS = ["general", "members", "brand"] as const
type Tab = (typeof TABS)[number]

export function SettingsView() {
  const router = useRouter()
  const pathname = usePathname()
  const param = useSearchParams().get("tab")
  const tab: Tab = TABS.includes(param as Tab) ? (param as Tab) : "general"

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <PageHeader title="Workspace settings" description="Manage your workspace, members and brand." />
      <Tabs value={tab} onValueChange={(value) => router.replace(`${pathname}?tab=${value}`, { scroll: false })}>
        <TabsList>
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="members">Members</TabsTrigger>
          <TabsTrigger value="brand">Brand</TabsTrigger>
        </TabsList>
        <TabsContent value="general" className="mt-4">
          <GeneralSettings />
        </TabsContent>
        <TabsContent value="members" className="mt-4">
          <MembersSettings />
        </TabsContent>
        <TabsContent value="brand" className="mt-4">
          <BrandSettings />
        </TabsContent>
      </Tabs>
    </div>
  )
}
