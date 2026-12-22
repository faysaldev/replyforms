# replyforms-client

Next.js 16 (App Router, Cache Components) · Tailwind 4 · shadcn/ui · TanStack Query · react-hook-form + zod.
Talks to `replyforms-server` only through its REST API; the two projects share no code.

## Run locally

```bash
pnpm install
cp .env.example .env.local      # NEXT_PUBLIC_API_URL=http://localhost:4100/api/v1
pnpm dev                        # http://localhost:3100  (the API must be running)
```

| Script | What it does |
|---|---|
| `pnpm api:types` | Regenerates `src/lib/api/schema.d.ts` from the running API's `/openapi.json` (`OPENAPI_URL=` to override) |
| `pnpm test` | Vitest unit tests (builder operations, store, answer validation) |
| `pnpm typecheck` / `pnpm lint` / `pnpm build` | checks |

Run `pnpm api:types` whenever the server's routes or DTOs change: TypeScript then flags every call site that no longer matches.

## Structure

```
src/
├─ app/                     routes only (thin): (auth)/*, invites/[token], w/[workspace]/{,settings,account}
├─ features/<domain>/       api.ts (TanStack Query hooks) · schemas.ts (zod) · components/
│  ├─ auth/                 login, register, forgot/reset password, verify email, Google button
│  ├─ users/                me, profile, password, sessions
│  ├─ workspaces/           shell, sidebar, switcher, gate, settings (general, members, brand, email, API keys, privacy), invite acceptance
│  ├─ forms/                forms list, create dialog, actions menu, typed hooks
│  ├─ builder/              the form builder (see below)
│  ├─ renderer/             what respondents see (builder preview, /f, /embed), incl. live file uploads
│  └─ public/               the live form: submit, uploads, Turnstile, embed bridge
├─ components/app/          shared app components (TextField, SubmitButton, PageHeader…)
├─ components/ui/           shadcn/ui
├─ lib/api/                 typed openapi-fetch client, single-flight token refresh, ApiError
└─ proxy.ts                 optimistic route guard (reads the ff_session hint cookie)
```

## How auth works on the client

- The API sets httpOnly cookies; every request uses `credentials: "include"`.
- On a 401 the client calls `POST /auth/refresh` **once** (shared by all concurrent requests), then retries.
  The server treats a replayed refresh token as theft, so refreshes must never run in parallel.
- `proxy.ts` redirects signed-out users away from `/w/*` using the non-secret `ff_session` hint cookie.
  The API remains the real authority: if `/users/me` returns 401 the app clears cookies and goes to `/login`.
- Layouts always render `{children}` (required for Next.js instant navigation). Each `/w/[workspace]` page is
  wrapped in `<WorkspacePage>`, which suspends on URL data and gates on session + workspace membership.

## Form builder

`/w/[workspace]/forms/[formId]/edit`

- **State**: one zustand store per open form (`features/builder/store.ts`). Every edit is a pure function in
  `lib/definition.ts` (unit tested), so the structure the server validates always holds. Undo/redo keeps 100 steps;
  typing in one input within 1 s is a single step.
- **Field types**: `fields/registry.tsx` (labels, icons, defaults, time estimates). `fields/field-control.tsx` renders
  each type; the canvas shows it disabled, the preview and the public form use it live, so they always match.
- **Autosave** (`hooks/use-autosave.ts`): 0.8 s after the last edit, one request at a time, each carrying the revision it
  was based on. A 409 shows "Load latest / Keep mine" instead of overwriting another tab. Network errors retry with
  backoff; closing the tab fires a keepalive save and warns while changes are unsaved.
- **Publish** saves first, then publishes. A 422 puts each problem on its field and selects the first one.
- **Shortcuts**: ⌘Z / ⇧⌘Z undo/redo · ⌘S save · ⌘D duplicate · Delete remove · Esc deselect.
- **Current page**: clicked fields go to the page last used (`currentPageId` in the store); a new page becomes current.
- **Logic warnings**: `features/logic/validate.ts` mirrors the server's publish checks, so keep the two in step.
- **Small screens**: the palette and the field settings open as sheets; "Add field" stays in the bottom bar.

## Errors

Each area has an `error.tsx` that renders `components/app/error-screen.tsx`. The one in `/w/[workspace]` sits inside the
layout, so the sidebar stays usable when a page crashes.

## Public forms and embeds

- `/f/<slug>`: the live form, server-rendered (title/OG tags from the form), no account needed.
  Query parameters fill hidden fields and any question with a link name: `/f/abc?utm_source=newsletter&name=Ann`.
  `?lang=ar` picks a language the form offers.
- `/embed/<slug>`: the same form without page chrome. Only `/embed/*` may be framed by other sites
  (`next.config.ts` sets `frame-ancestors`); everything else is clickjacking-protected.
- `public/embed.js`: `<div data-replyforms="SLUG"></div><script async src="https://APP/embed.js"></script>`
  auto-resizes the iframe; `data-replyforms-popup="SLUG"` on any element opens the form in a popup,
  `data-replyforms-panel` in a slide-in panel, `data-replyforms-tab` adds a side tab and `data-replyforms-page` fills the page.
- File questions upload straight to object storage with progress (presigned PUT), then submit the upload ids.
- Optional bot challenge: set `NEXT_PUBLIC_TURNSTILE_SITE_KEY` here and `TURNSTILE_SECRET` on the API.

## Responses, insights and PDFs

- `/w/<ws>/forms/<id>/responses`: TanStack Table with filters in the URL (`?status=spam&range=7d&q=…&response=<id>`),
  column visibility remembered per form, bulk spam/delete, a detail drawer with file downloads, CSV export
  (direct download, or a background export with an emailed link for > 10,000 rows).
- `/w/<ws>/forms/<id>/insights`: views/starts/responses/completion rate/time, daily chart, drop-off funnel and
  per-question summaries (shadcn charts / Recharts; choice lists are plain HTML bars for long labels).
- `/print/forms/<id>` and `/print/responses/<id>`: paper layouts that open the browser's print dialog
  ("Save as PDF"), so no server-side PDF engine is needed.
- Deleting responses waits for the 7 s Undo message to close (or the page to be left) before calling the API
  (`features/responses/undo.ts`).
- The public form sends `view` on load, `start` on the first answer and `progress` when a new furthest question is
  answered (a handful of requests per respondent), plus `visitorId` with the submission. That id stands for one attempt:
  it survives a refresh and is replaced after each submit (`features/public/tracking.ts`).

## Logic, design, integrations and emails

- **Logic** (builder header → Logic): one card per rule; questions affected by a rule show a "Conditional" badge.
  `features/logic/engine.ts` mirrors the server engine (parity tests in `__tests__/engine.test.ts`), so the preview and
  the live form show, hide, require and skip pages exactly as the server validates them.
- **Design**: presets, colours, font, corners, logo and "hide branding", with a live preview. Themes render through
  `features/themes/themed-form-frame.tsx` (CSS variables, readable text colour picked from luminance) on `/f`, `/embed`
  and in the preview.
- **Integrations**: add a webhook (the signing secret is shown once), pause/resume, send a test, rotate the secret,
  see the last delivery; connect Google Sheets when the API has Google configured.
- **Settings → After submit / Emails**: "save unfinished responses" (Partial tab in Responses) and the confirmation
  email with answer tokens.
- **Drafts**: the public form keeps answers in `localStorage` per form version and restores them with a "Start over"
  option; they are cleared after submitting.


## Better forms (roadmap phase 2)

- **Shared rules**: `features/logic/{engine,piping,quiz}.ts`, and `features/i18n/` mirror the server
  (`forms.logic.ts`, `forms.quiz.ts`, `forms.i18n.ts`, `forms.piping.ts`). Change both sides together. The server's
  result is the one that counts; quiz answers never reach the respondent's browser before they submit.
- **Logic dialog**: Rules, Calculations, Endings and Quiz. The first matching ending wins, otherwise the thank-you screen.
- **Form settings → Access / Sharing**: password, closing date, limits, one response per person, email code, save for
  later, link preview and "hide from search engines".
- **Save for later**: the emailed link is `/f/<slug>#resume=<token>`. The token stays in the fragment, so it is never sent
  to a server log, and is removed from the address bar when the page opens.
- **Custom CSS** is scoped to the form (`features/themes/custom-css.ts`). There is no custom JavaScript on purpose: forms
  share a domain with the app.
- **Submit stays inactive until React is ready**; an earlier click would reload the page and lose the answers.
- **Templates**: `/w/<ws>/templates`. **Brand kit**: workspace settings → Brand.

## Connect and analyse (roadmap phase 3)

- **Integrations**: `features/integrations/catalog.ts` lists every service with the boxes its connection needs. A new
  service is one entry there plus its adapter on the server.
- **Automations**: `features/automations/`, per form and for the whole workspace. Same conditions as form logic.
- **Responses**: stage, tags, assignee, notes, saved views and a board. Changes show at once and are put back if the
  server refuses (`features/responses/review.ts`).
- **PDFs** of one or many responses now come from the server; `features/pdf/` sets the branded or own-PDF template.
- **Appointments**: `renderer/controls/appointment.tsx` loads free times through `SlotsContext` (live form or preview).
  `features/logic/appointment.ts` mirrors the server's `forms.appointment.ts`. The server has the last word on a time.
- **Google Analytics / Meta Pixel**: by ID only (`features/public/visit-tags.ts`). Nothing loads before the visitor
  agrees, unless the owner turned the question off.
- **`/developers`** is written from the server's public `openapi.json` on each visit.

## Business tools (roadmap phase 4)

- **Pages**: `/w/<ws>/leads` (list and pipeline), `/tasks`, `/approvals`; `/approve/<id>` for approvers without an account.
- **Permissions**: `features/forms/components/form-role.tsx` gives the role for the open form. It can differ from the
  workspace role, so form screens must ask it and not `useWorkspace()`.
- **Custom domains**: `src/proxy.ts` looks up host + path at the API and rewrites to `/f/<slug>`. No other page of the app is
  served there. Any `*.localhost` name works for trying it out: add the domain in Settings → Domains first.
- **Tag Manager** loads only on a customer's own domain, never on the app's domain, because it can run any script.
- **Offline forms**: `public/form-sw.js` keeps one form page on the device; responses and files wait in IndexedDB
  (`features/public/offline.ts`) and are sent when the connection is back. Service workers need HTTPS or localhost.
- **Payments**: `features/public/components/payment-screens.tsx` is what people see on the way back from Stripe.

## ReplyForms homepage and assets

Visitors see the landing page at `/`. Signed-in visits continue through `/dashboard` to the last workspace. The interactive demo keeps sample replies only in component state. ScrollTrigger effects respect reduced motion.

Set `NEXT_PUBLIC_SITE_URL` to the canonical public client origin before building. Without an override, metadata uses the Vercel production host when available and otherwise falls back to http://localhost:3100. The white social preview is `public/brand/social.png` (1200 × 630). Icons in `src/app` supply document metadata. Keep `public/brand/symbol.png` accessible for API emails.

Use the ReplyForms snippets generated by Share for new embeds. The loader still recognizes the original attributes and event names on existing sites.
