import { getPublicForm } from "@/lib/api/server"

/** Makes a form installable under its own name. `start` is the page it was opened on (custom domains have their own paths). */
export async function GET(request: Request, { params }: RouteContext<"/f/[slug]/manifest.webmanifest">) {
  const { slug } = await params
  const form = await getPublicForm(slug)
  if (!form?.settings.offline) return new Response("Not found", { status: 404 })
  const wanted = new URL(request.url).searchParams.get("start")
  const start = wanted && /^\/[a-z0-9-]*$/.test(wanted) ? wanted : `/f/${form.slug}`
  const icon = (size: number, purpose: string, suffix = "") => ({ src: `/icon-${size}${suffix}.png`, sizes: `${size}x${size}`, type: "image/png", purpose })
  return Response.json(
    {
      id: start,
      name: form.title,
      short_name: form.title.slice(0, 30),
      description: form.description?.slice(0, 200) ?? undefined,
      display: "standalone",
      start_url: start,
      scope: start,
      background_color: form.theme.backgroundColor,
      theme_color: form.theme.primaryColor,
      icons: [icon(192, "any"), icon(192, "maskable", "-maskable"), icon(512, "any"), icon(512, "maskable", "-maskable")],
    },
    { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "no-cache" } },
  )
}
