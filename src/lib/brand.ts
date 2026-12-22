export const tagline = "Create forms. Collect replies. Take action."
export const description =
  "Build online forms, surveys and event registrations with ReplyForms. Share a link, embed a form on your site and explore responses with live charts."
export const site = new URL(
  process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3100"),
)
export const socialImage = { url: "/brand/social.png", width: 1200, height: 630, alt: `ReplyForms — ${tagline}` }
