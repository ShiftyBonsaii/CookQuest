// Side dishes. A side is either a quick one (rice, salad…), an AI idea, or
// another of your recipes. Quick and AI sides store amounts for one serving,
// so they scale with the servings like the rest of the meal.

import type { Lang } from './i18n';
import { effectiveIngredients, keepsDaysFor, servingsOf, stepsFor } from './stash';
import type { Ingredient, Nutrition, Recipe, Side, Step } from './types';

interface QuickSide {
  id: string;
  name: Record<Lang, string>;
  how: Record<Lang, string>;
  ingredients: { name: Record<Lang, string>; amount: number | null; unit: string; aisle: string }[];
  nutrition: Nutrition;
}

/** Everyday sides with amounts and nutrition for one serving. */
export const QUICK_SIDES: QuickSide[] = [
  {
    id: 'rice',
    name: { en: 'Rice', cs: 'Rýže' },
    how: { en: 'Rinse, then simmer covered in 1.5× the water for 12–15 min.', cs: 'Propláchni a vař přikrytou v 1,5× tolik vody 12–15 min.' },
    ingredients: [{ name: { en: 'Rice', cs: 'Rýže' }, amount: 75, unit: 'g', aisle: 'pantry' }],
    nutrition: { kcal: 270, protein: 5, carbs: 59, fat: 0.5, fibre: 0.5 },
  },
  {
    id: 'potatoes',
    name: { en: 'Boiled potatoes', cs: 'Vařené brambory' },
    how: { en: 'Peel, cut into chunks and boil in salted water for 20 min.', cs: 'Oloupej, nakrájej a vař v osolené vodě 20 min.' },
    ingredients: [{ name: { en: 'Potatoes', cs: 'Brambory' }, amount: 250, unit: 'g', aisle: 'produce' }],
    nutrition: { kcal: 190, protein: 5, carbs: 43, fat: 0.3, fibre: 4.5 },
  },
  {
    id: 'mash',
    name: { en: 'Mashed potatoes', cs: 'Bramborová kaše' },
    how: { en: 'Boil the potatoes for 20 min, drain, mash with warm milk and butter.', cs: 'Brambory vař 20 min, sceď a rozmačkej s teplým mlékem a máslem.' },
    ingredients: [
      { name: { en: 'Potatoes', cs: 'Brambory' }, amount: 250, unit: 'g', aisle: 'produce' },
      { name: { en: 'Milk', cs: 'Mléko' }, amount: 50, unit: 'ml', aisle: 'dairy' },
      { name: { en: 'Butter', cs: 'Máslo' }, amount: 10, unit: 'g', aisle: 'dairy' },
    ],
    nutrition: { kcal: 290, protein: 6, carbs: 46, fat: 10, fibre: 4.5 },
  },
  {
    id: 'roast',
    name: { en: 'Oven potatoes', cs: 'Pečené brambory' },
    how: { en: 'Cut into wedges, toss with oil and salt, bake at 220 °C for 30–35 min.', cs: 'Nakrájej na měsíčky, promíchej s olejem a solí, peč na 220 °C 30–35 min.' },
    ingredients: [
      { name: { en: 'Potatoes', cs: 'Brambory' }, amount: 250, unit: 'g', aisle: 'produce' },
      { name: { en: 'Oil', cs: 'Olej' }, amount: 1, unit: 'tbsp', aisle: 'pantry' },
    ],
    nutrition: { kcal: 300, protein: 5, carbs: 43, fat: 11, fibre: 4.5 },
  },
  {
    id: 'pasta',
    name: { en: 'Pasta', cs: 'Těstoviny' },
    how: { en: 'Boil in salted water as the pack says.', cs: 'Uvař v osolené vodě podle návodu na obalu.' },
    ingredients: [{ name: { en: 'Pasta', cs: 'Těstoviny' }, amount: 80, unit: 'g', aisle: 'pantry' }],
    nutrition: { kcal: 285, protein: 10, carbs: 57, fat: 1.5, fibre: 2.5 },
  },
  {
    id: 'couscous',
    name: { en: 'Couscous', cs: 'Kuskus' },
    how: { en: 'Pour over the same amount of boiling water, cover for 5 min, fluff with a fork.', cs: 'Zalij stejným množstvím vroucí vody, přikryj na 5 min a načechrej vidličkou.' },
    ingredients: [{ name: { en: 'Couscous', cs: 'Kuskus' }, amount: 70, unit: 'g', aisle: 'pantry' }],
    nutrition: { kcal: 250, protein: 9, carbs: 51, fat: 0.5, fibre: 3.5 },
  },
  {
    id: 'dumplings',
    name: { en: 'Bread dumplings', cs: 'Houskové knedlíky' },
    how: { en: 'Slice and steam or warm in a pan with a little water for 5 min.', cs: 'Nakrájej a prohřej v páře nebo na pánvi s trochou vody 5 min.' },
    ingredients: [{ name: { en: 'Bread dumplings', cs: 'Houskový knedlík' }, amount: 150, unit: 'g', aisle: 'bakery' }],
    nutrition: { kcal: 330, protein: 10, carbs: 66, fat: 2.5, fibre: 3 },
  },
  {
    id: 'bread',
    name: { en: 'Bread', cs: 'Chléb' },
    how: { en: 'Slice and serve, or toast it.', cs: 'Nakrájej a podávej, nebo opeč.' },
    ingredients: [{ name: { en: 'Bread', cs: 'Chléb' }, amount: 70, unit: 'g', aisle: 'bakery' }],
    nutrition: { kcal: 175, protein: 6, carbs: 33, fat: 1.5, fibre: 4 },
  },
  {
    id: 'salad',
    name: { en: 'Green salad', cs: 'Zelený salát' },
    how: { en: 'Tear the lettuce, slice the cucumber, dress with oil, salt and a little vinegar.', cs: 'Natrhej salát, nakrájej okurku, zakápni olejem, osol a přidej trochu octa.' },
    ingredients: [
      { name: { en: 'Lettuce', cs: 'Hlávkový salát' }, amount: 60, unit: 'g', aisle: 'produce' },
      { name: { en: 'Cucumber', cs: 'Okurka' }, amount: 60, unit: 'g', aisle: 'produce' },
      { name: { en: 'Olive oil', cs: 'Olivový olej' }, amount: 1, unit: 'tbsp', aisle: 'pantry' },
    ],
    nutrition: { kcal: 135, protein: 1, carbs: 3, fat: 13, fibre: 1.5 },
  },
  {
    id: 'veg',
    name: { en: 'Steamed vegetables', cs: 'Zelenina na páře' },
    how: { en: 'Steam or boil for 5–6 min, until just tender.', cs: 'Vař v páře nebo ve vodě 5–6 min, ať zůstane křupavá.' },
    ingredients: [{ name: { en: 'Broccoli', cs: 'Brokolice' }, amount: 150, unit: 'g', aisle: 'produce' }],
    nutrition: { kcal: 50, protein: 4, carbs: 7, fat: 0.5, fibre: 4 },
  },
];

export function quickSide(q: QuickSide, lang: Lang, id: string): Side {
  return {
    id,
    name: q.name[lang],
    how: q.how[lang],
    ingredients: q.ingredients.map((i) => ({ name: i.name[lang], amount: i.amount, unit: i.unit, aisle: i.aisle })),
    nutrition: q.nutrition,
  };
}

/** Nutrition of the recipe itself, per serving (follows "My version"). */
export function mainNutrition(r: Recipe): Nutrition | null {
  return (r.myVersion && r.useMyVersion ? r.myVersion.nutrition : null) ?? r.nutrition ?? null;
}

/** A side's ingredients for one serving. */
export function sidePerServing(side: Side, recipes: Recipe[]): Ingredient[] {
  const k = side.scale ?? 1;
  if (side.recipeId) {
    const r = recipes.find((x) => x.id === side.recipeId && !x.deleted);
    if (!r) return [];
    const per = k / servingsOf(r);
    return effectiveIngredients(r).list.map((i) => ({ ...i, amount: i.amount == null ? null : i.amount * per, swaps: undefined }));
  }
  return side.ingredients.map((i) => ({ ...i, amount: i.amount == null ? null : i.amount * k }));
}

export function sideNutrition(side: Side, recipes: Recipe[]): Nutrition | null {
  let n: Nutrition | null = side.nutrition ?? null;
  if (side.recipeId) {
    const r = recipes.find((x) => x.id === side.recipeId && !x.deleted);
    n = r ? mainNutrition(r) : null;
  }
  const k = side.scale ?? 1;
  return n && k !== 1 ? scaleN(n, k) : n;
}

function scaleN(n: Nutrition, k: number): Nutrition {
  return { kcal: n.kcal * k, protein: n.protein * k, carbs: n.carbs * k, fat: n.fat * k, fibre: (n.fibre ?? 0) * k };
}

/** How long a side keeps: rice is shorter, the rest like other leftovers. */
export function sideKeepsDays(side: Side, recipes: Recipe[]): number {
  const r = side.recipeId ? recipes.find((x) => x.id === side.recipeId) : undefined;
  return keepsDaysFor(r ?? { title: side.name, ingredients: side.ingredients });
}

function addN(a: Nutrition, b: Nutrition): Nutrition {
  return {
    kcal: a.kcal + b.kcal,
    protein: a.protein + b.protein,
    carbs: a.carbs + b.carbs,
    fat: a.fat + b.fat,
    fibre: (a.fibre ?? 0) + (b.fibre ?? 0),
  };
}

export interface Meal {
  /** Main ingredients, then each side's, for the recipe's own servings. */
  ingredients: Ingredient[];
  /** Index in `ingredients` where each side starts. */
  sideStart: number[];
  steps: Step[];
  /** Per serving, main + sides (null when the main has no estimate). */
  nutrition: Nutrition | null;
  sideNames: string[];
}

/**
 * The whole meal: the recipe plus its sides, all for the recipe's own number
 * of servings, so the usual scaling (servings ÷ recipe servings) works on it.
 */
export function mealOf(r: Recipe, recipes: Recipe[], tr: (side: string, how: string) => string): Meal {
  const main = effectiveIngredients(r).list;
  const ingredients: Ingredient[] = [...main];
  const steps: Step[] = [...stepsFor(r)];
  const sideStart: number[] = [];
  let nutrition = mainNutrition(r);
  const sides = r.sides ?? [];
  for (const side of sides) {
    const per = sidePerServing(side, recipes);
    sideStart.push(ingredients.length);
    const idx = per.map((_, k) => ingredients.length + k);
    for (const i of per) ingredients.push({ ...i, amount: i.amount == null ? null : i.amount * servingsOf(r) });
    const sideRecipe = side.recipeId ? recipes.find((x) => x.id === side.recipeId) : undefined;
    const how = side.how ?? (sideRecipe ? stepsFor(sideRecipe).map((s) => s.text).join(' ') : '');
    steps.push({ text: tr(side.name, how), ingredients: idx, minutes: null });
    const sn = sideNutrition(side, recipes);
    if (nutrition && sn) nutrition = addN(nutrition, sn);
  }
  return { ingredients, sideStart, steps, nutrition, sideNames: sides.map((s) => s.name) };
}

/**
 * The next portion size for a side, in round steps of its main ingredient. The
 * step grows with the amount (10 g under 100, 25 under 300, 50 under 1000, then
 * 100; ½ for pieces). No upper limit: it's your portion. Recipe sides go in quarters.
 */
export function stepSide(side: Side, dir: 1 | -1): number {
  const k = side.scale ?? 1;
  const main = side.recipeId ? undefined : side.ingredients.find((i) => i.amount);
  if (!main?.amount) return Math.max(0.25, Math.round((k + 0.25 * dir) * 4) / 4);
  const base = main.amount;
  const weight = /^(g|ml|gram|grams)$/.test(main.unit.toLowerCase());
  const now = base * k;
  const at = dir > 0 ? now : now - 1e-6;
  const step = !weight ? 0.5 : at < 100 ? 10 : at < 300 ? 25 : at < 1000 ? 50 : 100;
  const next = dir > 0 ? (Math.floor(now / step + 1e-6) + 1) * step : (Math.ceil(now / step - 1e-6) - 1) * step;
  return Math.max(step, next) / base;
}

/** Set a side's portion from a typed amount of its main ingredient (per serving). */
export function scaleForAmount(side: Side, amount: number): number | null {
  const main = side.recipeId ? undefined : side.ingredients.find((i) => i.amount);
  if (!main?.amount || !(amount > 0)) return null;
  return amount / main.amount;
}

/** A quick side's name in the app's language (others keep their own name). */
export function sideName(side: Side, lang: Lang): string {
  const q = QUICK_SIDES.find((x) => x.name.en === side.name || x.name.cs === side.name);
  return q ? q.name[lang] : side.name;
}
