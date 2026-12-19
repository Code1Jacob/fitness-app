# AGENTS.md: instructions for Codex and other coding agents

## What this is
**Fuel**: a personal nutrition, micronutrient and physique tracker for one user (Jacob) on an iPhone.
It is a progressive web app (installed to the home screen from Safari), deployed on Vercel from this repo.

Roles: Jacob is the creative architect. Claude is the project manager and writes tickets in `docs/BACKLOG.md`.
Codex and Claude Code implement tickets. Do one ticket per PR unless told otherwise.

## Commands
```bash
npm install
npm test          # vitest unit tests (must pass)
npm run build     # type check + production build (must pass)
npm run dev       # local dev server; /api functions do not run locally
```
Before you finish any task: `npm test && npm run build` must both succeed.

## Stack
- React 19 + TypeScript + Vite. Plain CSS in `src/styles.css` (no CSS framework).
- Data lives on the phone in IndexedDB via Dexie (`src/lib/db.ts`). Use `useLiveQuery` for reactive reads.
- Server functions in `/api/*.ts` (Vercel, Web `Request`/`Response` handlers, named `GET`/`POST` exports).
- Barcode scanning: `barcode-detector` ponyfill with a locally served ZXing WebAssembly file (Safari has no native BarcodeDetector).

## Where things live
| Path | Purpose |
| --- | --- |
| `src/lib/nutrients.ts` | Every nutrient key, unit and USDA/Open Food Facts mapping. Single source of truth. |
| `src/lib/foods.ts` | `FoodItem` type; USDA and Open Food Facts → `FoodItem` mappers |
| `src/lib/compounds.ts` | Food Detective catalog: sweeteners, additives, triggers. Detection by E-number, allergen tag, keyword |
| `src/lib/targets.ts` | Personal targets engine (DRI baseline → body/goal → training → overrides) |
| `src/lib/detective.ts` | Pattern finder linking compounds to check-in ratings |
| `src/lib/db.ts` | Dexie schema, logging helpers, backup export/import |
| `src/lib/api.ts` | Client calls to `/api/*` and Open Food Facts |
| `src/screens/*` | Today, AddFood (search/scan/photo/recent/quick), Detective, Progress, Me |
| `api/*` | Server functions: USDA proxy, Gemini photo analysis, status |

## Rules
1. **The repo is public. Never commit keys, tokens, `.env` files or Jacob's personal data** (weights, logs, lab results). Keys live only in Vercel environment variables: `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY` (photo AI, any one works; optional `AI_PROVIDER` to force one first), `USDA_API_KEY`.
2. `/api/*.ts` files must stay self-contained: no imports from `src/` or each other (Vercel bundles each file alone).
3. Per-100 g nutrient values use the units in `NUTRIENTS` (`g`, `mg`, `µg`, `kcal`). Convert at the edges, never in UI code.
4. Log entries store a **snapshot** of the food. Never mutate old entries when food data changes.
5. Compound tracking is **neutral**: note, never judge or warn. Tone everywhere is calm and factual.
6. Every target shows a confidence label (`standard`, `adjusted`, `experimental`, `lab`) and a one-line `why`.
7. Mobile first: design for a 390 px wide iPhone screen, safe-area insets, thumb-reachable actions. Dark theme tokens are CSS variables in `styles.css`.
8. Dexie schema changes need a new `db.version(n)` with an upgrade path. Never break existing data on the phone.
9. Add or update unit tests in `src/lib/*.test.ts` for any logic change.
10. Keep dependencies minimal. Ask before adding a large library.

## Deploy
Push to `main` → Vercel deploys production. Pull requests get preview URLs automatically.
