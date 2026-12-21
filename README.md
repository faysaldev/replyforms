# formforge-client

Next.js 16 (App Router, Cache Components) · Tailwind 4 · shadcn/ui · TanStack Query · react-hook-form + zod.
Talks to `formforge-server` only through its REST API; the two projects share no code.

## Run locally

```bash
pnpm install
cp .env.example .env.local      # NEXT_PUBLIC_API_URL=http://localhost:4100/api/v1
pnpm dev                        # http://localhost:3100  (the API must be running)
```

| Script | What it does |
|---|---|
| `pnpm api:types` | Regenerates `src/lib/api/schema.d.ts` from the running API's `/openapi.json` (`OPENAPI_URL=` to override) |
| `pnpm typecheck` / `pnpm lint` / `pnpm build` | checks |

Run `pnpm api:types` whenever the server's routes or DTOs change: TypeScript then flags every call site that no longer matches.

## Structure

```
src/
├─ app/                     routes only (thin): (auth)/*, invites/[token], w/[workspace]/{,settings,account}
├─ features/<domain>/       api.ts (TanStack Query hooks) · schemas.ts (zod) · components/
│  ├─ auth/                 login, register, forgot/reset password, verify email, Google button
│  ├─ users/                me, profile, password, sessions
│  └─ workspaces/           shell, sidebar, switcher, gate, settings (general, members, invites), invite acceptance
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
