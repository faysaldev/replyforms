import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, ArrowUp, Check, FileSpreadsheet, MessagesSquare, Plus, Users, Webhook } from "lucide-react"
import { Logo, LogoMark } from "@/components/app/logo"
import { Hero } from "@/features/landing/demo"
import { Navigation } from "@/features/landing/navigation"
import { links } from "@/features/landing/links"
import { ScrollEffects } from "@/features/landing/motion"
import { UseCases } from "@/features/landing/use-cases"
import { Plane } from "@/features/landing/scene"
import { site, description, tagline } from "@/lib/brand"
import "@/features/landing/landing.css"

export const metadata: Metadata = {
  title: { absolute: "ReplyForms — Free Online Form Builder & Survey Maker" },
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
}

const faqs = [
  [
    "Is ReplyForms free to use?",
    "Yes. Sign up for free to build and publish forms, collect replies and export your results to CSV. You don’t need a credit card.",
  ],
  ["Do people need an account to reply?", "No. Anyone with the public link can fill out an open form from their phone or computer."],
  [
    "Can I put a form on my website?",
    "Yes. Publish your form, open Share and copy the embed code. Choose an inline form to show it on the page or a popup that opens from a button.",
  ],
  [
    "Can I use my own branding?",
    "Open Design in the builder to add your logo, pick your colors and fonts, and hide the ReplyForms credit.",
  ],
  [
    "Can a question change based on an earlier answer?",
    "Yes. In the logic editor you can show, hide or require a question, or skip ahead to another page based on a previous reply.",
  ],
  [
    "Can I take payments in a form?",
    "Yes. Connect your own Stripe account and set a fixed price or one worked out from the answers. The money goes straight to you. Stripe takes its usual fee, and ReplyForms adds none.",
  ],
  [
    "How do I get my responses out?",
    "Download a CSV from Responses, print an individual reply as a PDF, or connect a tool like Google Sheets, Notion or Slack to send each new submission there.",
  ],
]
const comparison = [
  ["Plan", "Free", "Paid", "Paid"],
  ["Forms", "Unlimited", "Unlimited", "Unlimited"],
  ["Monthly replies", "No monthly cap", "1,000 included", "Unlimited*"],
  ["Team members", "Invite by role", "3 included", "Unlimited"],
  ["Remove branding", "Yes", "Yes", "Yes"],
  ["Custom subdomain", "Yes", "Yes", "Yes"],
]

function Comparison() {
  return (
    <section className="rf-section rf-compare rf-wrap" id="compare">
      <h2>How ReplyForms compares</h2>
      <p>See what’s included for free alongside two paid form builders.</p>
      <table>
        <caption className="sr-only">Form builder plan comparison</caption>
        <thead>
          <tr>
            <th scope="col">Features</th>
            <th scope="col">
              <LogoMark className="size-6" /> ReplyForms
            </th>
            <th scope="col">Typeform Plus</th>
            <th scope="col">Tally Pro</th>
          </tr>
        </thead>
        <tbody>
          {comparison.map(([key, ...values]) => (
            <tr key={key}>
              <th scope="row">{key}</th>
              {values.map((v, i) => (
                <td key={i}>
                  {v === "Yes" ? (
                    <>
                      <Check aria-hidden size={20} />
                      <span className="sr-only">Yes</span>
                    </>
                  ) : (
                    v
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <small>
        *Tally’s fair use policy applies. Plans can change. See <a href="https://www.typeform.com/pricing">Typeform pricing</a> and{" "}
        <a href="https://tally.so/pricing">Tally pricing</a> for details.
      </small>
    </section>
  )
}

export default function Home() {
  const schema = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "ReplyForms",
    url: site.href,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    description,
    image: new URL("/brand/social.png", site).href,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  }
  return (
    <div id="top" className="rf-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
      <a className="sr-only focus:not-sr-only" href="#content">
        Skip to content
      </a>
      <Navigation />
      <main id="content">
        <Hero />
        <UseCases />
        <section className="rf-section rf-wrap rf-integrations" id="integrations">
          <h2>Where replies go next</h2>
          <div className="rf-row">
            <article>
              <FileSpreadsheet />
              <h3>Tables and calendars</h3>
              <p>Add each response to Google Sheets, Notion or Airtable, and appointments to Google Calendar.</p>
            </article>
            <article>
              <MessagesSquare />
              <h3>Your team</h3>
              <p>Post new responses in Slack or Discord, or let automations tag them and assign them to the right person.</p>
            </article>
            <article>
              <Users />
              <h3>Your contacts</h3>
              <p>Send people to Mailchimp, HubSpot or Salesforce as they reply, without copying anything over.</p>
            </article>
            <article>
              <Webhook />
              <h3>Anything else</h3>
              <p>
                Start a workflow in Zapier, Make or n8n, or build your own with webhooks and the <Link href="/developers">API</Link>.
              </p>
            </article>
          </div>
        </section>
        <Comparison />
        <section className="rf-section rf-wrap rf-faq" id="faq">
          <h2>Frequently asked questions</h2>
          <div>
            {faqs.map(([q, a]) => (
              <details name="questions" key={q}>
                <summary>
                  {q}
                  <Plus size={20} />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
        <section className="rf-finale">
          <Plane id="closing-wing" />
          <h2>Ready for your first reply?</h2>
          <Link className="rf-button rf-black" href="/register">
            Create a free form <ArrowRight size={18} />
          </Link>
        </section>
      </main>
      <footer className="rf-footer rf-wrap">
        <div>
          <a className="inline-flex" href="#top">
            <Logo />
          </a>
          <p>{tagline}</p>
        </div>
        <nav aria-label="Footer">
          {links.map(([name, href]) => (
            <a key={href} href={href}>
              {name}
            </a>
          ))}
          <a href="#integrations">Integrations</a>
          <Link href="/developers">API</Link>
        </nav>
        <a href="#top">
          Back to top <ArrowUp size={16} />
        </a>
      </footer>
      <ScrollEffects />
    </div>
  )
}
