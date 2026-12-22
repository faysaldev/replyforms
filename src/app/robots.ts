import type { MetadataRoute } from "next"
import { site } from "@/lib/brand"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/w/", "/print/", "/dashboard", "/invites/", "/embed/"] },
    sitemap: new URL("/sitemap.xml", site).href,
  }
}
