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

## T2 · Lab results → personal targets · replaced by T12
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

## T4 · Water and supplements · done (#2); water removed Dec 19 at Jacob's request, supplements kept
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

---

# Priority queue (Jacob, Dec 19): T11, T12, T13 first, in parallel

## T11 · Chat logger (the main way to log food) · todo
Jacob wants logging to feel like texting: "just had a potato" (optionally with a photo) → "Added." The AI must
actually estimate (size from the photo, preparation, context), not use a fixed number per food, and ask a question
only when the answer would change calories by more than ~25%.

**UI**
- New `Chat` screen. The big center button in the tab bar opens Chat (replacing the current `+` add panel as the
  default). Tabs become: Today · Detective · [Chat] · Progress · Me. The full add panel (search, scan, photo, quick)
  stays reachable from each meal card's `+` on Today and from a small "More ways to add" link in Chat.
- Message list (user right, assistant left), text input, camera button (`capture="environment"`), library button.
  Photos show as small thumbnails in the thread.
- Assistant replies are short: `Added: baked potato, medium (~210 g) · 195 kcal · 5 g protein`. One line per item.
- When the AI asks a question, show quick-reply chips (e.g. `Small` `Medium` `Large`) under it.
- `Undo` chip on the latest "Added" message removes those entries.
- Each day has its own thread. A new day starts empty. Header shows the date with ‹ › to browse past days' threads
  (read-only for past days unless Jacob sends a message there, which logs to that date).

**Storage**
- Dexie `db.version(2)` adds `chats: '++id, date, at'` with
  `{ id, date, at, role: 'user' | 'assistant', text, image?: string /* JPEG thumbnail ≤ 40 KB, data URL */, entryIds?: number[], quickReplies?: string[] }`.
  Existing tables unchanged; no data loss on upgrade. Chats are included in backup export/import.

**Server: `POST /api/chat`** (self-contained file, Gemini like `api/analyze-photo.ts`, with the same model picking and fallback)
- Request: `{ message, image?: base64 JPEG, now: ISO time, context }` where `context` holds today's entries
  (`id, name, grams, kcal, meal`), today's totals and targets for kcal/protein/carbs/fat, the last 12 chat messages,
  and the 30 most-used food names with their usual grams. Never send lab results or check-ins.
- Response (JSON schema enforced): `{ reply: string, actions: Action[], question?: string, quickReplies?: string[] }`
  where `Action` is one of
  `{ type: 'add', items: [{ name, grams, confidence, meal?, per100g: {...same fields as analyze-photo}, compounds: string[] }] }`,
  `{ type: 'update', entryId, grams }`, `{ type: 'remove', entryId }`.
- Prompt rules: estimate from the photo when present (plate, hand and utensil scale, visible oil/sauce); for text-only
  use the most likely typical portion and state it in the reply; ask at most one short question, and only when the
  answer would move calories by >25% (pizza slices, "a bowl of" pasta, restaurant meals); handle multi-item messages
  ("2 eggs and toast with butter"); handle corrections ("actually it was 2", "remove the shake"); answer questions
  about the day ("how much protein left?") from the context with no actions; meal comes from the message or the time;
  tone calm, never judgmental, never lectures.

**Client**
- `src/lib/chat.ts`: `applyActions(actions, date)` → adds via `logFood` (source `ai`, micros filled with
  `fillMicros` + `photoMatches` from `src/lib/photo.ts`, compounds via `matchCompoundNames`), updates or removes
  today's entries by id (ignore ids not in that date). Returns created entry ids for Undo.
- Unit tests for `applyActions` with mocked responses: add 2 items, update grams, remove, ignore unknown id.

**Done when:** "had a medium baked potato with butter" logs 1–2 items in one reply; "had pizza" asks how many slices
with chips; tapping `2` logs it; "remove the pizza" removes it; past days' threads are viewable; `npm test && npm run build` pass.

## T12 · "Know me" deep profile · todo (replaces T2)
A page that collects as much as Jacob wants to share so targets are computed, not guessed. Every field optional.
Reached from Me → "Know me" card showing a completeness meter (e.g. 40%).

**Sections and fields** (stored on `Profile` as optional nested objects; settings JSON, so no Dexie change)
- Body: weight (existing), body fat % + method (DEXA, smart scale, calipers, estimate), waist, neck, hips, goal weight, goal body fat %.
- Activity: average daily steps, job type, training type (lifting, cardio, sport), days, minutes, intensity, cardio minutes/week.
- Vitals and sleep: resting heart rate, blood pressure, average sleep hours, sleep quality.
- Blood work: entries of `{ marker, value, unit, refLow?, refHigh?, date }` with history per marker. Marker presets:
  vitamin D (25-OH), ferritin, iron, B12, folate, magnesium, zinc, total cholesterol, LDL, HDL, triglycerides,
  fasting glucose, HbA1c, TSH, total and free testosterone, hs-CRP, sodium, potassium, creatinine, ALT, AST. Free-text marker allowed.
- Diet: pattern, foods avoided, allergies and intolerances, usual caffeine, alcohol per week.
- Medications and supplements (free text list; supplements link to the T4 stack).
- Goal: target physique in Jacob's words, timeline.

**How it feeds the engine** (deterministic, every change explained in the target's `why`)
- Body fat % known → Katch-McArdle (exists). If no BF% but waist + neck + height → US Navy formula estimate, labeled `adjusted`.
- Average daily steps known → replace the lifestyle factor with BMR × 1.2 + steps × 0.0005 × weightKg kcal (non-exercise walking), labeled `adjusted`.
- Blood work never auto-changes doses. Show the latest result under the related nutrient row on Today
  (vitamin D → Vitamin D row, ferritin/iron → Iron, B12, folate, magnesium, zinc), marked out of range only against
  the range Jacob entered. Let him set a custom target from there (`confidence: 'lab'`, why: "Set by you after <marker> <value> on <date>").
- Goal weight draws a dashed goal line on the Progress weight chart.
- Lab data stays on the phone; never sent to any AI endpoint.

**Done when:** filling steps + waist/neck changes the calorie target with a clear `why`; entering vitamin D 22 ng/mL
with range 30–100 shows "below your range" on the Vitamin D row; completeness meter updates; tests cover Navy formula and steps math.

## T13 · Day history and 7-day averages · todo
Every day is kept and easy to look back on.
- In Progress, add a "Days" list: every day with food logged, newest first, showing date, kcal, protein/carbs/fat,
  micros hit (e.g. 14/23) and check-in average if any. Infinite scroll or "Show more" in pages of 30.
- Tapping a day opens Today on that date (add an `openDay(date)` callback in `App.tsx` that sets the date and switches to the Today tab).
- "7-day averages" card above it: kcal, protein, carbs, fat, fiber vs targets, plus "Weekly gaps": the 5 micronutrients
  with the lowest average % of target over the last 7 logged days, and the 3 compounds eaten most often.
- Days with only supplements don't count as logged days (see `doseNutrients`).
- Unit tests for the averaging and gaps logic in `src/lib/history.ts`.

---

## Parking lot (ideas, not scheduled)
- Voice logging from Siri or a Shortcut straight into the chat (needs cloud sync T6, because Shortcuts open Safari, not the home-screen app).
- Talking to a Claude assistant outside the app that can read and update the log (needs T6 and an API).
