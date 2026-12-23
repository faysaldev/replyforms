"use client"

import { LockIcon } from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import type { ComponentType } from "react"
import { EmptyState } from "@/components/app/empty-state"
import { PageHeader } from "@/components/app/page-header"
import { UnsavedChanges } from "@/components/app/unsaved-changes"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AuditSettings } from "@/features/audit/components/audit-settings"
import { DomainSettings } from "@/features/domains/components/domain-settings"
import { PaymentSettings } from "@/features/payments/components/payment-settings"
import { SsoSettings } from "@/features/sso/components/sso-settings"
import { workspacePath } from "@/lib/navigation"
import { useWorkspace } from "../../context"
import { BrandSettings } from "./brand-settings"
import { DeveloperSettings } from "./developer-settings"
import { EmailSettings } from "./email-settings"
import { GeneralSettings } from "./general-settings"
import { MembersSettings } from "./members-settings"
import { PrivacySettings } from "./privacy-settings"

const TABS: { id: string; label: string; Panel: ComponentType }[] = [
  { id: "general", label: "General", Panel: GeneralSettings },
  { id: "members", label: "Members", Panel: MembersSettings },
  { id: "brand", label: "Brand", Panel: BrandSettings },
  { id: "email", label: "Email", Panel: EmailSettings },
  { id: "domains", label: "Domains", Panel: DomainSettings },
  { id: "payments", label: "Payments", Panel: PaymentSettings },
  { id: "sso", label: "Sign-in", Panel: SsoSettings },
  { id: "developers", label: "API keys", Panel: DeveloperSettings },
  { id: "privacy", label: "Privacy", Panel: PrivacySettings },
  { id: "audit", label: "Audit log", Panel: AuditSettings },
]

/** For admins and owners. Others leave a workspace from their account page. */
export function SettingsView() {
  const { workspace, can } = useWorkspace()
  const router = useRouter()
  const pathname = usePathname()
  const param = useSearchParams().get("tab")
  const tab = TABS.find((t) => t.id === param) ?? TABS[0]!

  if (!can("ADMIN")) {
    return (
      <div className="mx-auto max-w-4xl">
        <EmptyState
          icon={LockIcon}
          title="Only admins can open the workspace settings"
          action={
            <Button variant="outline" asChild>
              <Link href={workspacePath(workspace.slug)}>Go to Home</Link>
            </Button>
          }
        >
          Ask an owner or admin of {workspace.name} if something needs to change.
        </EmptyState>
      </div>
    )
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <PageHeader title="Workspace settings" description="Your workspace, its members, brand, emails, domains and data." />
      <UnsavedChanges>
        {(guard) => (
          <Tabs value={tab.id} onValueChange={(value) => guard(() => router.replace(`${pathname}?tab=${value}`, { scroll: false }))}>
            <TabsList className="h-auto max-w-full flex-wrap justify-start gap-0.5 group-data-horizontal/tabs:h-auto *:h-7 *:flex-none">
              {TABS.map((t) => (
                <TabsTrigger key={t.id} value={t.id}>
                  {t.label}
                </TabsTrigger>
              ))}
            </TabsList>
            {TABS.map(({ id, Panel }) => (
              <TabsContent key={id} value={id} className="mt-4">
                <Panel />
              </TabsContent>
            ))}
          </Tabs>
        )}
      </UnsavedChanges>
    </div>
  )
}
