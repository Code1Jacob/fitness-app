# Fuel

Personal nutrition, micronutrient and physique tracker. Installable iPhone web app.

- **Log food**: USDA search, barcode scan (Open Food Facts), meal photo AI (Gemini), quick add.
- **Personal targets**: calories, macros and 30+ micronutrients tuned to body, training and goal, each with a confidence label.
- **Food Detective**: notes sweeteners, additives and common triggers in everything eaten, plus daily check-ins and a pattern finder.
- **Progress**: daily weigh-ins, 7-day average, weekly intake averages.

## Setup (Vercel)
1. Import this repo in Vercel (framework: Vite).
2. Environment variables: one photo AI key, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` or `GEMINI_API_KEY` (Google AI Studio has a free tier; with several, they are tried in that order), plus `USDA_API_KEY` (api.data.gov, free).
3. Open the deployed URL in Safari on iPhone → Share → Add to Home Screen.

## Develop
```bash
npm install
npm test
npm run build
```
See `AGENTS.md` for architecture and rules, `docs/BACKLOG.md` for the roadmap.
