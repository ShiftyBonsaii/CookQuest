# CookQuest

Your personal cookbook. Collect recipes, make them your own and keep track of
what you eat, with a little game on top.

Paste a recipe, a link (including YouTube videos) or a photo of a cookbook page, or share one from another
app, and the AI turns it into a clean recipe with ingredients, steps, servings,
tags and nutrition. Plan your week, shop for it, cook step by step and earn XP
and Cookaroos (the app's coins) as you go. Everything syncs between your
Android phone and your PC.

**Version 0.10.0.** See [CHANGELOG.md](CHANGELOG.md) for what changed in each
version. The newest Android build is on the
[Latest Android build](https://github.com/ShiftyBonsaii/CookQuest/releases/tag/android-latest) page.

Built with Expo / React Native (Android and web), Supabase for sync, and the
Gemini API (free tier) for the AI. The AI sits behind a small provider layer,
so you can switch it to the Claude API in the app's settings.

The app is available in English and Czech.

## Features

### Recipes
- Add a recipe by pasting text, a link, or **up to 5 photos** (cookbook pages,
  handwritten cards, screenshots). You can also share to the app from Android.
- The AI pulls out ingredients, steps (and writes them if they're missing),
  servings, time and nutrition per serving. It also adds tags for meal, main
  ingredients, diet and allergens (e.g. "Contains lactose").
- You check everything on a review screen before saving. Tags are picked from
  chips, and units from a list (pcs, g, tbsp, clove, pinch, can…).
- Change servings with −/+, or tap an ingredient's amount and type how much
  you have (e.g. 500 g of pasta): the whole recipe scales to match.
- **Cook now** (chip on Recipes): your recipes sorted by how many ingredients
  you're missing from the Stash; ones that use up food going off soon come first.
- Use your own photos for a recipe (camera or gallery), or add one after
  cooking. Photos are shrunk to about 100 KB. When you're signed in they're
  moved to Supabase Storage, so only a link is synced.
- **Swaps:** 2–3 AI alternatives for main ingredients, each saying how the
  dish changes.
- **My version:** tell the AI how you want a recipe; it keeps the original
  and shows what changed. It can also change the number of portions, e.g.
  "same amounts, smaller portions".
- **Sides:** add a side dish to a recipe: a quick one (rice, potatoes,
  dumplings, salad…), an AI idea, or another of your recipes. Sides scale with
  servings and count in nutrition, shopping, the planner and cooking mode.
  Set your own portion of each side with − and +, and when you make extra,
  say so at the end of cooking: it goes to Stash as leftovers.

### Meal planner
- Week view (Mon–Sun) with breakfast, lunch and dinner, opened from the week
  strip on Recipes.
- Pick from your recipes or Stash leftovers, and set the servings for each meal.
- **Plan with AI:** say what you feel like and the AI fills the empty slots
  for the rest of the week. It only uses your own recipes, your goal,
  allergies and what's in your Stash. You can also ask it to pick a single meal.
- One tap adds everything missing for the week to the shopping list.
- Today's planned meal is the big card on Recipes.

### Cooking mode
- One step at a time, with timers. The screen stays on, and you can tick off
  ingredients per step.
- At the end: how much did you eat, an optional photo of your dish, rewards,
  and used amounts are taken out of your Stash (with Undo).

### Stash
- **To grab:** shopping list grouped by aisle. It merges ingredients across
  recipes and skips what you already have.
- **In stash:** what's at home. Ticking things off the shopping list moves
  them here.
- **My products:** products you buy often. Scan barcodes on Android (uses the
  free Open Food Facts database).
- **Cooked:** leftovers with an eat-by countdown, Freeze/Thaw and one-tap
  "Ate ½ / 1 / 1½ / All". Leftovers keep 3 days by default; fish and rice 2,
  soups and stews 4. You can change it per recipe.
- **Use-by dates:** tap an item in the Stash to set one (today … 1 month). It
  turns gold 2 days before and red when past, and a reminder comes at 10:00 the
  day before (with the Leftovers reminder on).
- **Spices** have no amount, because nobody weighs them. Each cook that uses one
  takes a little off a hidden guess (about 12 cooks per jar). When it gets low,
  the Stash says it might be running low: tick it if there's still enough, or
  put it on the shopping list. Recipes show spice amounts as a rough "~" hint.
- An **ingredient dictionary** (about 150 everyday items, with English and Czech names)
  makes "chicken breast fillets", "Chicken breasts" and the Czech name for
  chicken breast count as the same thing. It also suggests a general name when you type, even with
  typos.

### Family
- Start a family in Me → Family and share its invite code. Others sign in
  with their own account and join with the code.
- The family gets a shared shopping list and Stash, shown next to your own.
  Anyone can add items or tick them off, and family items show who added them.
- Filter Stash by All / Mine / Family, and hold an item to move it between
  your list and the family's. Choose where new shopping items go by default.
- Recipes, the meal plan, stats, XP and Cookaroos stay personal.

### Stats
- Today / Week / Month: calories against your target, plus protein, carbs,
  fat and fibre.
- Eating out (AI estimates the calories), workouts (by hand or from Health
  Connect), and training-day targets.
- Monthly and yearly Wrapped-style recaps.
- Hold a meal in the list for options: change how much you ate, put it back
  in Stash, remove it from history, or delete the whole cook. Clear all food
  history in Settings → Start fresh (recipes, XP and Cookaroos stay).

### Me and the game
- Level and XP: each level needs a bit more XP than the last.
- **Level roadmap** up to level 100, with Cookaroos and items to claim at each
  level. Every 5th level doubles the reward and every 10th triples it.
- **Quests:** 1 daily, 4 weekly and 2 monthly. Rewards are paid out
  automatically.
- Cooking streak, badges, and a shop for app styles (Pixel medieval, Retro
  diner), frames, titles, confetti, a bell timer and comic recaps.
- Goal & training, and About me (diet, allergies, dislikes, kitchen). The AI
  uses these everywhere.
- **Settings:** language, light/dark theme, accent colour, tap vibration and
  reminders (Android): leftovers on their last day, shopping the evening
  before a planned meal, and a cooking streak about to end. All off by default.
  AI helper is a separate screen.

### Small things
- Each tab remembers where you scrolled. Tap the tab you're on again to jump
  back to the top.
- The intro can be reopened from Me.

## What syncs

With a Supabase account, these sync between devices: recipes (including your
photos), cooking log, Stash and shopping list, products, Stats log, the meal
plan and your profile. Your profile covers name, picture, XP, Cookaroos, shop
items, goal, About me and AI keys. Family items sync to everyone in the
family.

These stay on each device: theme, accent colour, language, vibration, Health
Connect and whether you've seen the intro.

Note: the PC (web) version stores data in the browser, which allows about 5 MB.
Photos only take space there until they're uploaded, so sign in to keep it
small. The Android app has no such limit.

## Getting the app

- **Android:** every push to `main` builds an APK with GitHub Actions ("Build
  Android app") and attaches it to the
  [android-latest release](../../releases/tag/android-latest). Builds are
  signed with the same key, so updates install over the old version.
- **PC:** `npm run build:web` builds the web version into `dist/`. It's hosted
  on Netlify (`netlify.toml`). On Netlify's free plan each production deploy
  costs 15 of the 300 monthly credits. To save credits, turn on "Stop builds"
  and deploy by hand when you want the web version updated.

## One-time setup

1. **Gemini key (free):** go to https://aistudio.google.com/app/apikey and
   choose Create API key. Paste the key in the app under Me → AI helper. The
   free tier limits requests per day. A photo of a recipe costs about the same
   as pasted text.
2. **Supabase (sync):** create a project at https://supabase.com. Open the
   SQL Editor, paste `supabase/schema.sql` and run it. The script includes the
   `grant` line that newer projects need. Run it again after updating the
   app; it only adds what's missing (for example the Family tables).
3. **Connect the builds to your project.** No database address is written in
   the code, so every copy of this repo uses its own. In Supabase, open
   Project Settings → API and copy the Project URL and the publishable key.
   - **Android:** in GitHub, open Settings → Secrets and variables → Actions
     and add two repository secrets, `SUPABASE_URL` and `SUPABASE_KEY`.
   - **PC (Netlify):** in Netlify, open Site configuration → Environment
     variables and add `EXPO_PUBLIC_SUPABASE_URL` and
     `EXPO_PUBLIC_SUPABASE_KEY`.
   - **Your own computer:** copy `.env.example` to `.env.local` and fill it in.

   With these set, each device only needs to sign in. A build without them
   still works: the app asks for the project address and key on the Account
   screen instead.

4. **Adding people (e.g. your family):** keep new sign-ups turned off in
   Supabase (Authentication → Sign In / Providers → Allow new users to sign
   up), so strangers can't create accounts on your project. To add someone:
   1. In Supabase, open Authentication → Users → Add user → **Create new
      user**.
   2. Enter their email and a starting password, and leave Auto Confirm User
      ticked.
   3. Send them the email and password. They sign in under Me → Sync &
      account, then join your family with its code under Me → Family.

   Don't use "Invite user": the invite email's link doesn't open the app.

## Developing

```bash
npm install
npx expo start          # dev server (share-to-app needs a development build)
npm run typecheck
npm run build:web       # web build into dist/
```

Add packages with `npx expo install <package>` so versions match the Expo SDK.
See `AGENTS.md` for Expo notes.

### Code layout

- `src/app/` holds the screens (Expo Router):
  - `(tabs)/`: Recipes, Stash, Stats, Me, plus the floating tab bar in `_layout.tsx`
  - `plan.tsx`, `plan-pick.tsx`: meal planner
  - `levels.tsx`, `quests.tsx`, `shop.tsx`: game screens
  - `add.tsx`, `review.tsx`, `recipe/[id].tsx`, `cook/[id].tsx`: recipe flow
  - `settings.tsx`: AI helper, or Settings with `?section=look`
- `src/components/` holds shared UI. `ui.tsx` has the buttons, cards, inputs
  and the Cookaroo `Coin`. `game.tsx` has the header, quests, photo panels
  and avatar.
- `src/lib/` holds the logic:
  - `ai/`: provider layer (Gemini / Claude, text and images), recipe
    extraction, meal-plan picks
  - `store.tsx`: app state, saving on the device, and Supabase sync (`sync.ts`)
  - `game.ts`: XP curve and quests. `shop.ts`: items, badges and level rewards
  - `stash.ts` and `foods.ts`: shopping list, matching and the ingredient
    dictionary
  - `plan.ts`: planner dates. `quantities.ts`: amounts, units and standard tags
  - `i18n.ts`: every string, in English and Czech. `theme.tsx`: colours, fonts
    and styles
- `supabase/schema.sql`: the single `items` table with row-level security.
