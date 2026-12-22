import type { Metadata, Viewport } from "next"
import "@fontsource-variable/geist"
import "@fontsource-variable/geist-mono"
import { AppProviders } from "@/providers/app-providers"
import { description, site, socialImage, tagline } from "@/lib/brand"
import "./globals.css"

export const metadata: Metadata = {
  metadataBase: site,
  applicationName: "ReplyForms",
  title: { default: "ReplyForms", template: "%s · ReplyForms" },
  description,
  manifest: "/site.webmanifest",
  robots: { index: false },
  openGraph: { type: "website", siteName: "ReplyForms", title: `ReplyForms — ${tagline}`, description, images: [socialImage] },
  twitter: { card: "summary_large_image", images: [socialImage] },
}
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#131315" },
  ],
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full bg-background font-sans text-foreground">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  )
}
