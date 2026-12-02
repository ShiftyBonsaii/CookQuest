# CookQuest

A personal recipe app with a game twist. Paste a recipe or a link (or share one
from another app) and the AI turns it into a clean recipe with ingredients,
steps, servings and calories. Cook it step by step, earn XP and coins, and keep
everything in sync between your Android phone and your PC.

Built with Expo / React Native (Android + web), Supabase for sync, and the
Gemini API (free tier) for the AI, behind a small provider layer so it can be
switched to the Claude API later.

## What's in stage 1

- Recipes: list with search and tags, add by pasting text or a link, Android
  share-to-app, AI extraction (writes steps if the source has none), review and
  edit before saving, servings scaling, per-serving calories and macros.
- Cooking mode: one step at a time, screen stays on, timers, per-step
  ingredient ticks, "how much did you eat?" at the end.
- Game layer: level + XP bar, cooking streak, coins, weekly quests.
- Sync: optional Supabase account; works offline without one.
- Settings: AI key and model, recipe language and units, light/dark mode and
  accent colour.

## What's in stage 2

- Stash: shopping list ("To grab") grouped by aisle, merged across recipes,
  skips what you already have, −/+ for extra; ticking moves things into
  "In stash". Cooking takes used amounts out of the stash (with Undo).
- Cooked leftovers: portions left, eat-by countdown, Freeze/Thaw, one-tap
  "Ate ½ / 1 / 1½ / All".
- My products: save products you buy, scan barcodes on Android (looked up in
  the free Open Food Facts database).
- Swaps: the AI suggests 2–3 alternatives for main ingredients (in the same
  request as extraction, or on demand for older recipes).
- My version: tell the AI how you want a recipe; it keeps the original and
  shows what changed.

Full Stats, goals/training, the shop and recaps come in later stages.

## Getting the app

- **Android:** every push to `main` builds an APK (GitHub Actions →
  "Build Android app") and attaches it to the **Latest Android build** release.
- **PC:** the web version is built with `npm run build:web` (output in `dist/`)
  and can be hosted on any static host (Netlify, Cloudflare Pages, Vercel).

## One-time setup

1. **Gemini key (free):** https://aistudio.google.com/app/apikey → Create API
   key → paste it in the app under Me → AI helper.
2. **Supabase (free, for sync):** create a project at https://supabase.com,
   open SQL Editor, paste `supabase/schema.sql` and run it. Then in the app go
   to Me → Sync & account and paste the Project URL and anon/publishable key
   (Project Settings → API). For easiest sign-up, turn off "Confirm email" in
   Authentication → Sign In / Providers → Email.
   Optionally add `SUPABASE_URL` and `SUPABASE_KEY` as GitHub Actions secrets so
   builds come pre-filled.

## Developing

```bash
npm install
npx expo start        # dev server (use a development build for share-to-app)
npm run typecheck
npm run build:web
```

Code layout: screens in `src/app` (Expo Router), shared UI in
`src/components`, logic in `src/lib` (`ai/` provider layer and recipe
extraction, `store.tsx` state + sync, `game.ts` XP/quests, `theme.tsx`).
