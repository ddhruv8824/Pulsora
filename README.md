# Pulsora — your AI CMO (MVP)

Enter a website. Pulsora learns the business, builds a marketing strategy, audits the
site for SEO and AI-search (GEO) readiness, and runs a team of AI agents that draft
marketing work into an approval queue. Nothing is published without a human.

## What the MVP does

| Area | What happens |
|---|---|
| **Onboarding** | Crawls the homepage + key pages (about, pricing, features…) |
| **Strategy (CMO brain)** | ICP, 3 personas, value props, competitors, keywords, subreddits, channel plan, content pillars, a 7-day plan |
| **Website audit** | 14 technical SEO + GEO checks (title, meta, H1, alt text, OG, JSON-LD, robots, sitemap, llms.txt…) with a score and AI-written fixes + ready-to-paste snippets |
| **Content Writer** | Full SEO blog article for a high-intent keyword |
| **X / LinkedIn** | Batches of posts in the brand voice |
| **Reddit Scout** | Searches recent Reddit threads for your keywords/subreddits, drafts helpful replies (with affiliation disclosure) + post ideas |
| **Hacker News** | Same, using the HN Algolia API, + Show HN ideas |
| **GEO agent** | Questions buyers ask AI assistants, quotable FAQ answers, and an `llms.txt` file |
| **Approval queue** | Approve / edit / reject / copy / mark as posted |

The home screen fits on one screen without scrolling (phones switch between three tabs): what needs
attention today, a box per channel (followers, views, last post), a visitor map, the journey and
the goals. Drafts can be approved in a pop-up without leaving it. Followers, views
and visits are sample numbers in the demo. Real projects show "No numbers yet", because connecting
social accounts is not built.

## Run it

Needs Node.js 22 or newer.

```bash
npm install
cp .env.example .env.local   # add your ANTHROPIC_API_KEY
npm run dev                  # http://localhost:3000
```

Without an API key the app runs in **demo mode**: the crawl and audit checks are real,
while the strategy and drafts are sample output, so you can click through everything for free.

Only public `http(s)` websites can be analysed. Addresses on localhost, private networks or cloud
metadata services are refused, also when a public site redirects there. Pages over 3 MB, or with
more than 20,000 HTML tags, are refused too.

If a Reddit or Hacker News search fails, the agent still drafts original post ideas and the
Activity list says that the search failed and why.

## Check it

```bash
npm test                     # fast, offline, never calls the Claude API
npm run typecheck
npm run build
```

## Investor demo (showcase mode)

The included `seed/showcase.json` shows **Kettleshift**, a made-up café software company with
hand-prepared sample data. To show a real company instead (ask them first, the demo is public),
generate the data once with the real pipeline, then serve it without live AI calls:

```bash
ANTHROPIC_API_KEY=sk-ant-... npm run showcase -- https://company.com   # writes seed/showcase.json
PULSORA_SHOWCASE=1 npm run dev
```

With `PULSORA_SHOWCASE=1` the demo is open to everyone, without a password. It starts on the
dashboard of the pre-generated company, clearly labelled as demo data, with a "How it works" page
and a queue that already has pending, approved, posted and rejected drafts. `/?start=1` replays
the analysis steps (~15 s). "Run agent" hands out prepared drafts.
The demo project cannot be deleted: the server refuses with a 403.

Each visitor gets a private copy of the sample data (a random cookie, kept in memory), so nobody
sees another visitor's edits. "Start over" resets it; a server restart does too.

## Deploy on Render

1. Render dashboard → **New → Blueprint** → pick this repo. `render.yaml` creates a free
   Node web service in showcase mode (no API key or disk needed; see the file for the paid setup).
2. Deploy. Every push to `main` redeploys automatically.

Going live with real AI calls: set `PULSORA_SHOWCASE=0`, add `ANTHROPIC_API_KEY` **and** set
`DEMO_PASSWORD`, otherwise anyone with the link can spend your Claude credit.

## Tech

- Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS 4
- Claude via `@anthropic-ai/sdk` with structured outputs (Zod schemas) — `lib/llm.ts`
- Storage: one JSON file (`data/pulsora.json`) behind `lib/db.ts` — swap for Postgres later
- Cheerio for crawling/auditing; Reddit public search + HN Algolia API for community listening

## Layout

```
app/                 pages (landing, /p/[id] dashboard, agents, queue, audit, strategy) + API routes
lib/llm.ts           Claude client, structured output helper, demo-mode switch
lib/strategy.ts      website → marketing strategy
lib/seo.ts           SEO/GEO checks + AI fixes
lib/agents/          the marketing agents
lib/safe-fetch.ts    the only way to load a user-supplied website (blocks private addresses)
lib/sandbox.ts       showcase mode: a private copy of the sample data per visitor
lib/sources.ts       Reddit + Hacker News search
lib/demo.ts          sample outputs for demo mode
lib/db.ts            JSON-file storage
tests/               test suite (npm test)
```

## Next steps (roadmap)

1. Auth + multi-user (Supabase), Postgres storage
2. Scheduled agent runs (daily) + email digest
3. One-click publishing (X API, LinkedIn API, WordPress/Webflow)
4. Our differentiators: lead discovery + enrichment, email outreach, AI voice calling, CRM & revenue tracking
