# Backlog

Tickets written by Claude (project manager). One ticket per PR. Each must pass `npm test && npm run build`.
Status: `todo` · `in progress (agent)` · `done`.

## Shipped in v0.1
Food log by meal, USDA search (basic + brands), barcode scan (Open Food Facts → USDA fallback), photo AI (Gemini),
quick add, recent/frequent foods, calorie ring + macro bars, 30+ micronutrient bars with personal targets and
confidence labels, compound tracking with neutral chips, daily check-in, pattern finder, 30-day summary export,
weigh-ins with 7-day average, weekly averages, JSON backup/restore, installable PWA.

---

## T1 · Full micronutrients for photo items · done (#1)
Photo AI estimates only a subset of micros. After analysis, match each item to the best USDA Foundation/SR Legacy
food (via `/api/usda-search`) and fill any micronutrient the AI left blank, keeping the AI's calories and macros.
- Show a small "micros from USDA: <food name>" line under each item; let the user pick a different match from the top 5.
- Acceptance: a photo of grilled chicken + rice ends with non-zero B6, niacin, selenium, phosphorus.

## T2 · Lab results → personal targets · todo
Add a "Lab results" card in Me: enter a marker (vitamin D 25-OH, ferritin, B12, magnesium, lipid panel), value, unit, date.
Show each result (with the lab's reference range, entered by the user) on the related nutrient's detail row.
Let the user set a custom target for that nutrient, e.g. the dose a doctor recommended, saved to `Profile.overrides`
with `confidence: 'lab'` and a `why` naming the result: "Set by you after <marker> of <value> on <date>."
- No automatic dose rules and no diagnosis. The app records and displays; the user (with their doctor) sets the number.
- Acceptance: entering vitamin D 22 ng/mL shows it under the Vitamin D row, and a custom target changes the bar and label to "Your number".

## T3 · Adaptive calorie target (physique coach v1) · todo
Each Monday, estimate real TDEE from the last 14 days: average logged kcal − (7-day-average weight change × 7700 / days).
Require ≥ 10 logged days and ≥ 8 weigh-ins. Blend 50/50 with the formula TDEE, update `kcal` target, show a weekly
check-in card on Today: "Last 2 weeks you averaged X kcal and moved Y lb/week. New target: Z kcal." with Accept / Keep.
- Store accepted adjustments in settings with history.
- Acceptance: unit tests for the estimator with synthetic data (cut, maintain, gain).

## T4 · Water and supplements · done (#2)
Water: +8 oz / +16 oz quick buttons on Today, target from profile (3.0 L men / 2.2 L women + 0.5 L per training hour).
Supplements: saved list (name, dose, nutrients per dose, e.g. creatine 5 g, vitamin D3 50 µg); one tap logs today's stack
and its nutrients count toward the micro bars. Supplements can carry compounds (e.g. sucralose in a flavored powder).

## T5 · Recipes and saved meals · todo
Build a recipe from logged foods or search results with grams per ingredient and number of servings → saves as a
custom `FoodItem` with combined per-100 g nutrients and union of compounds. "Save as meal" on any meal card; "Copy
yesterday's breakfast" shortcut.

## T6 · Cloud sync (Supabase free tier) · todo
Optional sync so data survives a lost phone and so Apple Health can push data in (T7). Supabase project with one
`events` table (user id, type, payload, updated_at), magic-link sign-in, last-write-wins merge with the Dexie tables.
Keep the app fully usable offline and without an account.

## T7 · Apple Health bridge via iOS Shortcuts · todo (needs T6)
Endpoint `/api/health-ingest` with a per-user secret token. Provide a Shortcut recipe in `docs/apple-health.md`:
Find Health Samples (weight, steps, sleep, active energy, workouts, today) → Get Contents of URL (POST JSON).
Personal automation runs it daily at 9 pm. Weight samples land as weigh-ins; steps and active energy feed T3.

## T8 · Progress photos · todo
Weekly front/side/back photos stored in IndexedDB (Blob), side-by-side compare slider between any two dates.
Photos never leave the phone unless included in a backup.

## T9 · Dopamine layer · todo
Streaks (logging days, check-ins, protein target hit), a satisfying ring-complete animation, haptic-style micro animations,
weekly "wins" recap card (most micros hit, best protein day). Keep it tasteful; no confetti spam.

## T10 · Detective v2 · todo
Per-symptom view: tap a symptom day and see everything eaten in the 48 h before, compounds highlighted. Add timing
fields (late meals within 2 h of sleep, meal size) as pseudo-compounds so the pattern finder can test them.
