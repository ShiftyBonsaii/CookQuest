# What's new in CookQuest

Each version lists what changed, newest first. The latest Android build is
always on the [Latest Android build](https://github.com/ShiftyBonsaii/CookQuest/releases/tag/android-latest)
page, and its notes show the newest section below.

## Next update (not released yet)

- Share a recipe with anyone: tap the share button on a recipe to get a link.
  Whoever opens it sees the recipe (in the app or in a browser) and can save
  it to their own recipes. They don't need to be in your family.
- Pasting a share link on the Add recipe screen opens that recipe straight away.

## 0.10.0 (13 Dec 2026)

- **Update from inside the app:** when a new version is out, Recipes shows
  "CookQuest x.y is out" with a Download button and what's new. Settings has a
  "Check for updates" button too.
- **Bigger food dictionary:** about 60 new items, including Greek yogurt
  (separate from plain yogurt), Cottage cheese (separate from quark), Olomoucké
  tvarůžky, Kefir, Almond and soy milk, Protein powder, Cod, Cherry tomatoes,
  Olives, Sauerkraut, Pickles, more fruit and veg, single nuts and seeds, and
  more spices. Kmín is now Caraway, and Římský kmín is Cumin.
- Also new in the dictionary: Sriracha, Chilli sauce, Oat milk (Ovesné mléko),
  Marjoram (Majoránka, counted as a spice), Cherries and Mango.
- Fixed: an ingredient with a long "to taste" note (like salt "podle chuti
  (pozor, tvarůžky jsou slané)") squashed its name into a thin column. The note
  now goes under the name, in the recipe and in cooking mode.
- Blueberries, raspberries and strawberries are now separate items (before they
  were all "Berries"), and words like "blueberries" or "frozen blueberries" are
  recognised.
- If a recipe needs chilli sauce and you only have Sriracha, the recipe says
  Sriracha could work instead. They stay separate items in the Stash.
- Hold an ingredient on a recipe to put just that one on the shopping list.
- **Not food on the shopping list:** shampoo, toilet paper, foil and the like
  get their own "Household, not food" group. Ticking them off just removes them,
  and they never go into the Stash. Most are spotted on their own (English and
  Czech), and the "Not food" chip marks anything else.

## 0.9.1 (3 Dec 2026, evening)

- **Cooking takes more out of the Stash:** amounts now match across units, so
  "2 eggs" counts against "2 pcs", 1 l of milk against 200 ml, cans against
  pieces, and spoons against ml or g.
- Stash items without an amount (like "garlic") show up at the end of cooking,
  and you tap the ones you used up.
- Adding to the Stash adds amounts the same way ("2 eggs" + "6 ks" = 8).

## 0.9.0 (3 Dec 2026, evening)

- **Cook now:** a chip on Recipes that sorts your recipes by how much you
  already have in the Stash ("You have it all", "Missing 2"). Recipes that use
  up food going off soon come first.
- **Use-by dates:** tap an item in the Stash to set one. It turns gold 2 days
  before and red when it's past, with a reminder at 10:00 the day before.
- **Recipes from YouTube:** paste a YouTube link (videos and Shorts) and the AI
  watches it. Amounts that weren't said or shown are guesses, and the review
  screen says so. Gemini only.
- The app now shows its version in Settings.

## 0.8.0 (3 Dec 2026, afternoon)

- **Your own amounts:** tap an ingredient's amount and type what you want.
  "Whole recipe" scales everything, "Only this" changes just that ingredient,
  and the calories update to match.
- **Spices** have no amount in the Stash. The app guesses when a jar might be
  running low, and you confirm it's fine or put it on the list. Recipes show
  spice amounts with a "~".
- **Hold a meal in Stats** for options: change the portion, put it back in the
  Stash, remove it from history, or delete the whole cook.
- **Side dishes:** your own portion size (any amount, round steps), and extra
  you made goes to the Stash as leftovers.
- **Leftover life** per dish (fish and rice 2 days, soups 4, otherwise 3),
  changeable per recipe.
- My version can change the number of servings.
- Settings → Start fresh clears your cooking and eating history.
- Food names from the dictionary and quick sides follow the app language, and
  so do the eating-out comments.
- Better dictionary suggestions (ground meat finds Minced meat, a tick for
  known items like milk).
- Faster AI for side dishes and the meal planner.

## 0.7.0 (3 Dec 2026, morning)

- **Family mode:** share a shopping list and Stash with the people you live
  with, using a join code.
- **Side dishes** for recipes: quick ones, AI ideas, or one of your recipes.
- **Photos in the cloud:** when signed in, photos move to Supabase Storage so
  only a link is synced.
- **Reminders** on Android: leftovers, shopping for planned meals, and your
  cooking streak.
- The photo header stays readable on light photos.
- The Supabase project details are no longer inside the code.

## 0.6.0 (2 Dec 2026, afternoon)

- **Meal planner** inside Recipes, with AI picks from your own recipes and a
  week's shopping list.
- **Quests** moved to Me: 1 daily, 4 weekly and 2 monthly.
- Add a recipe from photos (up to 3 pages), up to 5 photos per recipe.
- Tags picked from chips, a unit list in the editor, and richer AI tags
  (main ingredients, diet, allergens).

## 0.5.0 (2 Dec 2026, midday)

- **New look:** lime colours, photo headers, Oswald titles, floating tab bar,
  dark mode and a new app icon.
- Cookaroos (coins) with their own icon, a level roadmap up to level 100.
- Your own food photos, a food dictionary in English and Czech, haptics switch.
- Emojis removed from the app.

## 0.4.0 (2 Dec 2026)

- Shop, styles, badges, monthly and yearly recaps, Health Connect.

## 0.3.0 (2 Dec 2026)

- Stats, goals and training, and the Me tab.

## 0.2.0 (2 Dec 2026)

- Stash, leftovers, products, barcode scan, ingredient swaps and My version.

## 0.1.0 (2 Dec 2026)

- First version: recipes, AI extraction from text and links, cooking mode,
  levels and XP, sync, Czech and English.
