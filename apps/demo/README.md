# blockquilt demo

The live demo for [blockquilt](../../README.md): a chat page, a block gallery with a live JSON editor, and a security playground.

**Live:** [blockquilt.vercel.app](https://blockquilt.vercel.app) · [Gallery](https://blockquilt.vercel.app/gallery) · [Security playground](https://blockquilt.vercel.app/security)

```bash
# from the repository root
pnpm install
pnpm dev          # builds the library, then runs this app at http://localhost:3000
```

## Models

The chat has a **model picker** next to the message box. With no keys, only **Mock** is available: `/api/chat` streams canned responses, so the demo works out of the box. Mock mode responds to "sales"/"chart", "signup"/"form" and "pricing"/"plans" prompts.

To enable real models, copy `.env.example` to `.env.local`, add one or both keys, and restart:

| Key                 | Models in the picker                                                                                                  |
| ------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `ANTHROPIC_API_KEY` | Claude Opus 5.5, Claude Sonnet 5.5, Claude Haiku 5.5                                                                  |
| `OPENAI_API_KEY`    | ChatGPT models: `gpt-4.1`, `gpt-5.5`, `gpt-5.4-mini` by default (set `OPENAI_MODELS` to change)                       |
| `GEMINI_API_KEY`    | Gemini models: `gemini-flash-lite-latest` (default), `gemini-flash-latest` (free tier; set `GEMINI_MODELS` to change) |

Models without a key show as disabled with a hint. Optional `LLM_PROVIDER=anthropic|openai|gemini` picks the default selection.

The browser only sends an allowlisted model **id**; the server maps it to a provider and model (see `lib/models.ts`), so visitors can't make your key call arbitrary models. Claude answers via tool use, OpenAI via JSON-schema structured outputs, and Gemini via JSON mode (its decoder rejects the full schema); blockquilt validates all of them the same way.

## Pages

- `/`: chat with streaming responses and a host action log
- `/gallery`: every block type, editable as JSON, with live validation
- `/security`: hostile payloads rendered next to live DOM safety checks

## Deploying to Vercel

Import the repository and set **Root Directory** to `apps/demo`. `vercel.json` builds the library first.

### Free quota for real models

Real models run on your API keys, so each visitor gets a small free quota: **2 requests per 24 hours** by default, shared across all models (one Opus and one Sonnet request use it up, just like two of the same). After that, `/api/chat` answers `429` with a message saying when to try again, and the chat shows how many requests are left. **Mock** is always unlimited. A request whose model call fails doesn't count.

There are no accounts, so visitors are identified by their IP address, stored only as a SHA-256 hash. Clearing cookies doesn't reset the count. People behind one shared IP (an office, a mobile carrier) share a quota, and a VPN gets a new one.

| Variable                                                                         | Meaning                                            |
| -------------------------------------------------------------------------------- | -------------------------------------------------- |
| `DEMO_FREE_REQUESTS`                                                             | Requests per visitor per window (default `2`)      |
| `DEMO_WINDOW_HOURS`                                                              | Window length in hours (default `24`)              |
| `DEMO_RATE_LIMIT=off`                                                            | Turns the quota off (for local development)        |
| `DEMO_CONTACT_EMAIL`                                                             | Email shown when a visitor's free requests run out |
| `KV_REST_API_URL` + `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_URL` + `_TOKEN`) | Shared Redis store for the counts (recommended)    |

**On Vercel, connect a Redis store.** Without one, counts live in each server instance's memory, so they reset on cold starts and aren't shared between instances. In the Vercel dashboard, open **Storage → Create → Upstash for Redis** (free tier), connect it to this project, and redeploy; the `KV_REST_API_*` variables are added for you.

**Also set a monthly spending limit** in your AI provider's console (for Anthropic: Console → Settings → Limits). It is the final safety net if the quota is ever bypassed.
