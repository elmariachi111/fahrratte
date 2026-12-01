# Fahrratte

A people-first cycling network for Berlin, then Brandenburg and Mecklenburg-Vorpommern.
Beginners, leisure riders and people rethinking how they get around find company, rides and help,
through the website or through their own AI agent. No points, no leaderboards.

The full plan lives in [docs/PLAN.md](docs/PLAN.md). Work is tracked in GitHub issues, one per use case.

## Principles in code

| Principle | Where it lives |
| --- | --- |
| Agents are first-class members | `app/api/mcp/route.ts`: MCP server; personal agent tokens at `/me` |
| Exports in, links out | `src/lib/clean/`: one cleaning library used by the in-browser cleaner (`/import`) and the CLI; the server accepts only the strict clean-import format (`src/lib/clean/schema.ts`) |
| Take everything out, leave cleanly | `src/lib/my-data.ts`: export as JSON, delete with a receipt; `src/lib/retention.ts` + `tests/retention.test.ts` make sure every table is covered |
| Pseudonymous by default | New members get a random handle, never a name derived from their email |
| No PHP, boring tech | Next.js, TypeScript, Postgres, Drizzle, Better Auth |

## Walking skeleton: what works

- Join with a passkey, a magic link or Telegram; pick a handle on `/welcome` (UC2)
- Riding profile on `/me`: coarse home area (a district), pace, bikes, languages, what you look for; hidden unless you opt in (UC3)
- Browse without an account: list, map (MapLibre + OpenFreeMap) and routes members marked public (`/routes/[id]`), filtered by region, date, distance, pace, surface and bike type (UC1)
- Announce a ride with a map pin, surface, bike types, public or invite-link visibility, a link to the route on Komoot, Strava or elsewhere, and optionally a GPX route cleaned in the browser right in the form (UC4); routes have a name and description
- Rides for Berlin / Brandenburg / MV: list, announce, RSVP (going, maybe, leave), max riders, WhatsApp event link
- GPX import: cleaned in the browser or with the CLI (privacy zones cut, times dropped, only allow-listed fields)
- MCP server at `/api/mcp`: `list_rides` (with filters), `list_routes` (public routes), `get_ride`, `list_home_areas` (public); `create_ride`, `rsvp`, `import_clean_package`, `set_route_public`, `update_route_details`, `get_my_profile`, `update_my_profile`, `export_my_data` (with an agent token)
- Export all my data, remove an import, delete my account with a receipt

## Run locally

```bash
cp .env.example .env.local        # set DATABASE_URL and BETTER_AUTH_SECRET
npm install
npm run db:migrate
npm run dev
```

Any Postgres works locally (`postgres://…@localhost`). Without `RESEND_API_KEY`, sign-in links are printed to the server log.

Clean GPX files on your own machine:

```bash
npm run -s clean-export -- ride.gpx > clean.json    # --privacy-zone 800 --source strava
```

Connect an agent: create a token on `/me`, then point an MCP client at `https://<host>/api/mcp` with
`Authorization: Bearer <token>`.

## Deploy on Vercel

1. Import this repository at vercel.com/new. `vercel.json` pins functions to `fra1` (Frankfurt).
2. Add Neon Postgres from the Vercel Marketplace, region Frankfurt. It sets `DATABASE_URL`.
3. Set `BETTER_AUTH_SECRET` (`openssl rand -base64 32`), `BETTER_AUTH_URL` (the deployment URL),
   `RESEND_API_KEY` and `EMAIL_FROM`. For Telegram login, set `TELEGRAM_BOT_TOKEN` and send `/setdomain` to
   @BotFather with the site's domain.
4. Deploy. The `vercel-build` script runs the database migrations before `next build`.

## Tests

```bash
npm test          # cleaner, clean-import schema, retention coverage, tokens, time zones
npm run typecheck
```
