import type { MetadataRoute } from "next"
import { site } from "@/lib/brand"

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: site.href }, { url: new URL("/developers", site).href }]
}
