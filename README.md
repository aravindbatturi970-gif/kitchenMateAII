# KitchenMate AI

**Your Kitchen. Your Ingredients. Endless Possibilities.**

KitchenMate AI is a full-stack cooking assistant that turns the ingredients you already have into recipes you can actually cook. It tracks a private kitchen inventory (typed, spoken or photographed), compares it against a structured recipe database with deterministic quantity and unit matching, and shows what is ready now, what is almost ready, and what needs buying.

---

## Contents

1. [What is implemented](#what-is-implemented)
2. [Tech stack](#tech-stack)
3. [Run locally](#run-locally)
4. [Environment variables](#environment-variables)
5. [Database](#database)
6. [AI setup](#ai-setup)
7. [Admin access](#admin-access)
8. [Testing](#testing)
9. [Deploy to GitHub and Vercel](#deploy-to-github-and-vercel)
10. [Troubleshooting](#troubleshooting)
11. [Project structure](#project-structure)
12. [Known limitations](#known-limitations)

---

## What is implemented

### Public site
- Landing page with hero, three-step explanation, feature grid, popular recipes, honest testimonial placeholder (no fabricated reviews), FAQ, CTA, footer.
- Public recipe library and recipe detail pages for visitors, with a prompt to log in for kitchen matching.
- About, Contact (working stored-message form), Privacy Policy and Terms.
- Light / dark / system theme with no flash on load.

### Accounts
- Email + password registration, login, logout, forgot password, password reset, email verification, profile editing, avatar upload, password change and permanent account deletion.
- Passwords are hashed with scrypt (salt + timing-safe comparison). Sessions are httpOnly cookies stored as SHA-256 token hashes in the database.
- Password reset and email verification tokens are single-use and time-limited.

### Kitchen inventory
- Manual entry with category, quantity, unit, purchase date, expiry date, storage location and notes.
- Voice entry using the browser Speech Recognition API. The transcript is parsed server-side into structured ingredients (numbers, number words, units, aliases) with an editable review step.
- Photo capture/upload with server-side vision recognition. Detected ingredients are suggestions only; names, quantities and categories are confirmed before saving.
- Search, category filter, filters for expiring/expired/low stock, sort by name/expiry/quantity/recency, inline stock +/- and “finished”.
- Duplicate prevention: the same canonical ingredient and unit merges into one row instead of creating duplicates.
- Confirmed pantry staples (never assumed).

### Recipe engine (the core)
- 28 complete seeded recipes (Indian breakfasts, mains, non-veg, Indo-Chinese, Italian, snacks, desserts) with ingredients, quantities, units, steps, timers, nutrition estimates, allergens, tips and substitutions.
- Deterministic matching: canonical ingredient resolution with a large alias table (coriander/cilantro, capsicum/bell pepper, curd/yogurt, aloo/potato, etc.), unit-family conversion (mass/volume/count), quantity comparison, expired-item exclusion, pantry staples, optional ingredients.
- **Cook Now** only when every required ingredient is in stock in a sufficient quantity.
- **Almost Ready** with a configurable missing-ingredient limit, missing ingredient names and one-click shopping list.
- Transparent per-ingredient statuses and an “8 of 8 ingredients available” summary.
- Diet enforcement (vegan / vegetarian / eggetarian / non-vegetarian) and declared-allergen exclusion in the matching pipeline, not just UI filters.
- Filters: cuisine, meal type, dietary, max total time, max calories, difficulty, cost band, Cook Now / Almost Ready, search by recipe or ingredient, sorting and pagination.

### Recipes
- Recipe detail: large image, facts, scaled ingredients with availability badges, instructions, nutrition estimates, allergens with cross-contamination note, tips, substitutions.
- Serving calculator that scales quantities.
- **Cooking mode**: one step at a time, progress, keyboard navigation, per-step countdown timers.
- Favourites, share, “I cooked this” with rating + notes, report a recipe error.

### Planning, shopping and waste
- Multi-list shopping lists, grouped by category, searchable, purchase toggles, inline quantity edit, clear purchased, duplicate merging.
- Add all missing ingredients from a recipe at the chosen serving size; warns when an item is already in the kitchen.
- Weekly meal planner for breakfast, lunch, snacks and dinner, with rotation suggestions that exclude already-planned meals, and shopping-list generation from the whole week.
- Expiry tracking with expired/expiring lists, notifications and expiry-aware recipe ranking.
- Notifications generated from real inventory, meal plans and shopping state, with per-category preferences and read/dismiss state.
- Cooking history with ratings and notes, and “something different” recommendations that skip recent meals.

### AI assistant
- Server-side chat endpoint grounded in the user's actual inventory, pantry staples, diet, allergies, expired items and (optionally) the open recipe.
- The UI persists chat history locally, offers quick prompts and a clear-chat action.
- If no AI key is configured, the app says so plainly instead of faking responses.

### Admin
- Role-protected dashboard (page guard + every mutation re-checks the role).
- Application statistics, registered users, recipe create/edit/delete with structured ingredient and step editing, category management, and reported-error resolution.
- Database health and AI configuration status.

---

## Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Next.js 15 (App Router) + React 19 + TypeScript | Server rendering, server actions, route handlers |
| Styling | Tailwind CSS v4 + custom design tokens | One design system, light/dark tokens |
| Icons | lucide-react | Consistent icon set |
| Database | libSQL (`@libsql/client`) | Local SQLite-compatible file in development; same API against hosted Turso in production |
| Auth | Custom sessions (scrypt + httpOnly cookie) | No external auth dependency; full control over data scoping |
| AI | OpenAI-compatible Chat Completions API (server-side) | Vision + chat via one key; base URL configurable |

There is no ORM: the schema is explicit SQL in `lib/schema-sql.ts`, executed idempotently at startup, and queries are hand-written for predictable access control (`WHERE user_id = ?` on every private table).

---

## Run locally

Requirements: **Bun** (recommended, used by the scripts) and Node.js 20+.

```bash
bun install
bun run dev
```

Open <http://127.0.0.1:3000>. The database file is created automatically at `data/kitchenmate.db`, the schema is applied and the recipe catalogue is seeded on first request.

Commands:

```bash
bun run dev        # development server on 127.0.0.1:3000
bun run build      # production build
bun run start      # production server
bun run typecheck  # TypeScript check
bun run db:reset   # delete the local database file and reseed
bun run make-admin -- you@example.com [password]
bun run audit      # functional audit (see Testing)
```

You can use `npm`/`npx` instead of `bun`; the app itself has no Bun-specific runtime dependency.

---

## Environment variables

Copy `.env.example` to `.env.local` and fill in what you need. **The app runs with none of them set** (local database, AI features disabled with a clear message).

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | No | `file:./data/kitchenmate.db` by default. Use `libsql://…` for hosted Turso. |
| `DATABASE_AUTH_TOKEN` | With hosted libSQL | Auth token for the hosted database. |
| `TURSO_DATABASE_URL` | No | Alias of `DATABASE_URL`, read when that one is empty. |
| `TURSO_AUTH_TOKEN` | No | Alias of `DATABASE_AUTH_TOKEN`, read when that one is empty. |
| `OPENAI_API_KEY` | For AI features | Server-side key for vision + chat. Never exposed to the browser. |
| `OPENAI_BASE_URL` | No | Defaults to `https://freebuff.com/api/v1/paid`. Point at any OpenAI-compatible endpoint. |
| `AI_MODEL` | No | Chat model (default `gpt-4o-mini`). |
| `AI_VISION_MODEL` | No | Vision model (defaults to `AI_MODEL`). |

`OPENAI_API_KEY`, `DATABASE_AUTH_TOKEN` and any secret must stay in untracked env files or your host's secret store. `.env` and `data/*.db` are gitignored.

---

## Database

The schema lives in [`lib/schema-sql.ts`](lib/schema-sql.ts) and covers:

`users`, `sessions`, `auth_tokens`, `user_profiles`, `ingredient_categories`, `ingredients`, `kitchen_inventory`, `recipes`, `recipe_ingredients`, `recipe_instructions`, `favourites`, `recipe_views`, `shopping_lists`, `shopping_list_items`, `meal_plans`, `cooking_history`, `notifications`, `rate_limits`, `user_feedback`.

Key guarantees:

- Primary keys on every table; foreign keys with `ON DELETE CASCADE` for user-owned data.
- Unique constraints: one session token hash, one inventory row per user/ingredient/unit, one favourite per user/recipe, one meal per user/date/meal type, one notification per user/dedupe key, unique recipe slugs.
- Indexes on inventory by user and expiry, recipes by cuisine/diet/published, shopping items by list, meal plans by user/date, notifications by user/date.
- All private reads and writes are parameterised and scoped by `user_id`; recipes and categories are public.

### Reset and seed

```bash
bun run db:reset
```

This deletes local SQLite files (`data/kitchenmate.db`, `-wal`, `-shm`) and re-applies the schema and seeds. It refuses to delete a remote database.

### Hosted database (Turso)

1. Create a database at <https://turso.tech>.
2. Set `DATABASE_URL=libsql://<db>-<org>.turso.io` and `DATABASE_AUTH_TOKEN=…`.
3. Start the app once (locally or deployed). The schema and seed are applied automatically.

Any libSQL-compatible service works because the client is `@libsql/client`.

---

## AI setup

AI is used for exactly three things:

1. **Photo ingredient recognition** (`/api/ai/scan`)
2. **Chat cooking assistant** (`/api/ai/assistant`)
3. Vision/chat only — voice parsing and all recipe matching are deterministic and work without AI.

To enable it:

1. Create an API key with an OpenAI-compatible provider. On Freebuff: **Account → Developer API** (<https://freebuff.com/account/api>) and fund it.
2. Add the key to `.env.local`:
   ```bash
   OPENAI_API_KEY=sk-...
   # optional overrides
   OPENAI_BASE_URL=https://freebuff.com/api/v1/paid
   AI_MODEL=gpt-4o-mini
   AI_VISION_MODEL=gpt-4o-mini
   ```
3. Restart the dev server. The assistant page and scan dialog now work; Settings → AI services shows “Connected”.

Behaviour without a key: scan returns HTTP 503 with setup instructions, the assistant shows an “Assistant not configured” card, and everything else keeps working. API keys never reach the browser; all requests are made by server route handlers.

Rate limits: 12 scans/hour and 30 assistant messages/hour per user. The counts live in the `rate_limits` table, so they are shared by every server instance. If a database write fails, the app falls back to an in-memory count so login and sign-up keep working.

---

## Admin access

Promote an existing account or create one:

```bash
bun run make-admin -- admin@example.com 'a-strong-password'
```

If the email does not exist, the script creates a verified admin account and prints a one-time password. Admins get an **Admin dashboard** link in the sidebar; `/admin` redirects non-admins to `/dashboard`, and every admin action re-checks the role server-side.

From `/admin` you can view stats and users, create/edit/delete recipes (ingredient format `name | quantity | unit | optional | note`, steps `instruction | timer minutes`), manage ingredient categories and resolve reported errors.

---

## Testing

```bash
bun run typecheck          # must pass
bun run audit              # engine + schema + isolation audit (local DB)
```

The audit (`scripts/audit.ts`) creates a temporary database (set `DATABASE_URL=file:./data/audit.db`), seeds it and verifies:

- every recipe ingredient resolves to the catalogue and every image file exists;
- aliases resolve correctly;
- Cook Now succeeds with full stock and fails on a missing ingredient;
- insufficient quantities are flagged as low, not available;
- expired ingredients are excluded;
- pantry staples are honoured only when confirmed;
- milk/egg allergies and vegan/vegetarian preferences block recipes;
- unit conversion works and incompatible unit families are not merged;
- inventory/favourites are isolated per user;
- meal-plan upserts and notification dedupe prevent duplicates;
- deleting an account cascades private data.

Add HTTP smoke checks against a running server:

```bash
bun run dev
# in another terminal
BASE_URL=http://127.0.0.1:3000 DATABASE_URL=file:./data/audit.db bun scripts/audit.ts
```

This additionally checks the landing page, public recipe pages, the guest redirect on `/dashboard`, `/admin` protection, the unauthenticated 401 on the vision endpoint, and the contact page.

---

## Deploy to GitHub and Vercel

### 1. Push to GitHub

```bash
git init
git add .
git commit -m "KitchenMate AI"
git branch -M main
git remote add origin https://github.com/<you>/kitchenmate-ai.git
git push -u origin main
```

`.env.local`, `data/*.db`, `.next` and `node_modules` are ignored. Never commit API keys or database tokens.

### 2. Prepare the production database

Vercel's filesystem is ephemeral, so the local SQLite **file will not persist or be shared** between invocations. Create a hosted libSQL database (Turso is the straightforward option) and keep its URL and token for step 3.

### 3. Deploy on Vercel

1. **Add New Project** in Vercel and import the repository.
2. Framework preset: **Next.js**; build command `next build`; install command `bun install`; Node.js **22.x**.
   `bun.lock` is the only tracked lockfile, so Vercel installs with Bun. Do not commit `package-lock.json`.
3. Environment variables (Production and Preview):
   - `DATABASE_URL=libsql://…`
   - `DATABASE_AUTH_TOKEN=…`
   - `OPENAI_API_KEY=…` (only if you want AI features)
   - optionally `OPENAI_BASE_URL`, `AI_MODEL`, `AI_VISION_MODEL`
   Use the `libsql://` URL, never a `file:` path. A `file:` path on Vercel loses all data on every cold start.
   `lib/db.ts` stops with a clear error on Vercel when the URL or the token is missing.
4. Deploy. The first request creates tables and seeds the recipe catalogue against your hosted database.
5. Create your admin: run `bun run make-admin -- you@example.com '…'` locally **with the production `DATABASE_URL` set**, or register normally and promote the account with the same command.
6. Check `/login`, sign up, add an ingredient, open `/recipes?filter=cook-now`, and confirm persistence after a redeploy.

Auth redirects are relative, so no callback URL configuration is required. All routes are standard App Router pages; there is no custom rewrite needed.

### 4. Production build check

```bash
bun run build        # local build
bun run start
VERCEL=1 bun run build   # same build Vercel runs
```

`next.config.ts` keys its file-trace excludes on `VERCEL`. When Vercel sets this flag, the native `@libsql` driver stays in the server bundle. When the flag is unset, the excludes apply for the Cloudflare build. `freebuff.wrangler.jsonc` and `freebuff.open-next.config.ts` are Cloudflare files. Vercel ignores them, and there is no `vercel.json` to maintain.

---

## Troubleshooting

**The database file keeps disappearing on Vercel.** Expected — use hosted libSQL (above). Logs may show `file:` paths; check `DATABASE_URL` in the deployment environment.

**“AI features are not configured.”** No `OPENAI_API_KEY` on the server (or the app was not restarted after adding it). Settings shows the current state.

**AI returns 401/403.** The key is invalid or the base URL does not match the provider. Check `OPENAI_BASE_URL` (default `https://freebuff.com/api/v1/paid`).

**AI returns 429.** Provider rate limit or the app's per-user limit. Wait and retry; limits are 12 scans and 30 chats per hour per user.

**Photo upload fails.** Only JPG/PNG/WebP up to 3 MB are accepted. Vercel limits a function request body to 4.5 MB, and a base64 image is about 4/3 of the file size, so a larger photo is rejected before it reaches the app. HEIC photos from iPhones must be converted or shared as JPEG by the OS camera picker.

**Voice button does nothing.** Speech recognition is not supported in that browser (Safari private mode, some Linux builds) or microphone permission was denied. The transcript box still accepts typed ingredients and uses the same deterministic parser.

**Password reset link is not emailed.** This installation has no email provider; the reset link is returned on-screen for you to use. Connect an email service in `requestPasswordResetAction` to send it instead.

**A recipe photo is missing.** Every recipe references a file under `public/images/recipes/`. Replace or add the file, or edit the image path in the admin recipe editor. The audit reports missing image files.

**Cook Now is empty.** Every required ingredient must be in stock, unexpired, in a sufficient quantity. Confirm pantry staples (salt/oil/spices) in Settings → Pantry staples, and check the Almost Ready section for near matches.

**Recipe not shown for my diet.** Diet and declared allergies are enforced in matching, so `vegetarian` cannot see chicken and `milk` allergy cannot see paneer recipes. Adjust in Settings → Diet & allergies.

**Admin page redirects.** The signed-in account is not an admin. Run `bun run make-admin -- <email>`.

---

## Project structure

```
app/
  (public)/            landing, about, contact, privacy, terms + public layout
  (auth)/              login, register, forgot/reset password, verify email
  (app)/               dashboard, kitchen, favourites, history, planner,
                       shopping, assistant, settings, profile, notifications,
                       search, admin, cooking mode + app shell
  recipes/             public recipe library and detail (adaptive shell)
  actions/             server actions (auth, inventory, shopping, planner,
                       prefs, recipes, admin, contact)
  api/ai/              scan, voice, assistant route handlers
  api/search/          autocomplete
components/            UI, navigation, capture flows, recipe cards, editors
lib/
  schema-sql.ts        relational schema + indexes
  seed-data.ts         categories and ingredient catalogue with aliases
  seed-recipes.ts      28 structured recipes
  db.ts                libSQL client, query helpers, idempotent seed
  auth.ts / profile.ts session, password and profile helpers
  matching.ts          normalisation, unit conversion, matching, diet/allergen
  data.ts              typed data access for pages
  ai.ts                server-side AI client
scripts/               reset-db, make-admin, audit
public/images/         hero and recipe photography
```

---

## Known limitations

- **No email provider is connected.** Password reset and verification links are generated and shown in the UI rather than emailed. The flows are real and token-based; only delivery is missing.
- **AI requires a key.** Photo recognition and chat are unavailable until `OPENAI_API_KEY` is set. The rest of the app is fully functional without it.
- **Nutrition and cost are estimates**, labelled as such throughout. No live grocery pricing is fetched.
- **Rate limiting is stored in the database**, so all serverless instances share one limit. Each request costs one small database write.
- **Recipe photography is AI-generated** for this project and used as illustrative imagery; actual dishes may look different. Replace files in `public/images/recipes/` if you need photography of the exact preparation.
- **Recipe count is 28.** The admin editor and schema support adding more without code changes.

---

## Data and safety notes

- Every private query is scoped by user ID; admin routes are guarded twice (page + mutation).
- Allergens are declared per recipe and enforced; cross-contamination risk is always disclosed rather than implied safe.
- Expired ingredients are never counted as available and are flagged for discard.
- Nutrition output is explicitly not medical advice.
