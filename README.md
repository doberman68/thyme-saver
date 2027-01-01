# Thyme Saver

Paste a recipe link, get just the recipe: ingredients and steps, no ads or life story. For Murat and family first; served at `recipes.muratkilci.com` from a Docker container on a Hostinger VPS.

## Stack

- Next.js 16 (App Router) + TypeScript (strict) + Tailwind 4, `output: "standalone"` for Docker
- `cheerio` for HTML, `parse-ingredient` for ingredient lines, `ipaddr.js` for the SSRF guard
- File cache on the server's data volume (`DATA_DIR`), no external services
- Vitest for tests, pnpm

## Commands

```sh
pnpm dev          # local dev server
pnpm test         # unit, safety and fixture tests
pnpm typecheck && pnpm lint
pnpm build        # standalone server in .next/standalone
pnpm fixtures:save <name> <url> [--expect-none]   # save a real page as a fixture, minus reader comments
```

Saved pages (`tests/fixtures/*.html`) are other sites' content, so they are gitignored. Without them, `pnpm test` skips the real-page tests; re-save them from the URLs in `tests/fixtures/manifest.json`.

## App

- **`/`** paste a link (or tap Paste) or recipe text; today's planned recipe, the week, and your recipes
- **`/r?url=…`** recipe: serving scaler with kitchen fractions, US/metric switch, tickable ingredients, step timers, cook mode, save, plan, add to shopping list, edit, favorite, rating and notes, print, share. `noindex`. Also `/r?paste=1`, `/r?saved=<id>` (offline; `&x=2` opens it doubled)
- **Cook mode:** one step at a time in large type with that step's amounts and timer, Wake Lock, arrow keys and swipe, picks up where you left off
- **`/saved`** recipes: search by name or several ingredients ("chicken, rice"), filters, sorting, backup file to move to another device
- **`/plan`** week plan: recipes or notes per day, "Shop for N recipes" from today on
- **`/list`** shopping list: merges the same ingredient across recipes, adds up amounts, sorts by aisle
- **`/about`** what it does, credit to sources, opt-out, shortcuts
- **PWA:** manifest with icons and an Android share target (`/r?text=…`), service worker caches the app shell and recipe photos; API answers are never cached by the worker

Everything the cook makes (recipes, plan, list, timers, progress) is in localStorage through `lib/store.ts`; there are no accounts.

## Look

White enamel kitchenware: each recipe is a round plate with a cobalt rim (`components/Plate.tsx`) on a cool gray table. The rim doubles as the progress ring in cook mode, timers and loading. Orange is for the next thing to do, one per screen. Gabarito for headings and amounts, Atkinson Hyperlegible Next for reading at arm's length; both are self-hosted. Tokens are in `app/globals.css`.

## Deploy

- GitHub Actions (`.github/workflows/image.yml`) tests, then pushes `ghcr.io/doberman68/thyme-saver:sha-<commit>` (and `:latest` from `main`)
- The VPS runs `docker-compose.yml` as the Docker Manager project `thyme-saver`, behind the Traefik already on the box (Let's Encrypt). Cache and failure log live in the `data` volume.
- To update: redeploy the project with `TAG=sha-<commit>` (or `latest`)
- AI keywords: add `ANTHROPIC_API_KEY=<key>` to the project's environment next to `TAG` (`THYME_AI_MODEL` overrides the model). Without a key, keywords come from the recipe's own tags and main ingredients.

## Save to Obsidian

- The panel under each recipe builds a note in the shape of the vault's `_templates/recipe.md` (`type: recipe`, `course` and `cuisine` from fixed lists, `status: to-try`, Summary, Ingredients, Method, Notes, Source) and opens `obsidian://new` in the chosen vault and folder (default `Master 3.0`, `2-Personal/@3 Resources/Recipes`; changeable per device)
- Your rating, notes, cooked dates and favorite fill `rating`, `last_made`, `status` and the Notes section
- Copy note and Download .md are fallbacks when the Obsidian app isn't on the device

## Commands (app)

```sh
pnpm e2e      # Playwright smoke test (needs a build; uses tests/fixtures/*.html when present)
pnpm icons    # re-render PNG icons from public/icons/icon.svg
```

## API

- `GET /api/extract?url=<recipe-url>` → `Recipe` JSON, or `{ error, message }` with codes `INVALID_URL`, `BLOCKED_HOST`, `FETCH_FAILED`, `TIMEOUT`, `NO_RECIPE_FOUND`, `RATE_LIMITED`, `SITE_OPTED_OUT`
- `POST /api/text` with `{ "text": "…" }` → `Recipe` from pasted text
- `POST /api/keywords` with a `Recipe` → `{ keywords, course, cuisine, ai }` (Claude when `ANTHROPIC_API_KEY` is set, otherwise from the recipe)
- `GET /api/health` → `{ ok: true }` for the container health check
- `GET /api/image?url=<image-url>` → proxied photo (JPEG, PNG, WebP, AVIF, GIF; 8 MB cap; nothing stored)

## Extraction pipeline (`lib/extract`)

- **url.ts:** http/https only, ports 80/443 only, strip tracking params and hash, reject private, loopback, link-local, CGNAT and metadata addresses
- **fetchPage.ts:** `ThymeSaverBot/0.1` user agent, 8 s timeout, 5 MB cap, 5 redirects, each hop re-validated, private IPs refused again at DNS connect time (no rebinding)
- **robots.ts / blocklist.ts:** robots.txt honored for our bot (cached 24 h), opt-out list
- **Parsers, in order:** JSON-LD (`@graph`, arrays, `mainEntity`, `@id` refs, sloppy JSON) → microdata → WP Recipe Maker / Tasty Recipes / Mediavine Create markup
- **normalize.ts:** steps from strings, `HowToStep`, `HowToSection`; ISO durations; yield; image; author; tags
- **ingredients.ts / timers.ts:** quantity, range, unit, name, note, section; step timers (upper bound of ranges)
- **Ingredient sections:** JSON-LD has none, so headings like "Dough" and "Glaze" are recovered from the visible recipe card when every line matches
- **Mixed amounts:** "3 tablespoons plus 1/4 cup" gets no quantity, so the serving scaler can't rescale half of it
- Valid recipe = title + at least 1 ingredient + at least 1 step, else `NO_RECIPE_FOUND`

## Etiquette

One fetch per user request, cached 30 days; no crawling; source always shown and linked; recipe pages `noindex`; images proxied on view only.
