// Pure helpers for the Stash: matching ingredient names, adding recipe
// ingredients to the shopping list, and taking used amounts out of the
// kitchen after cooking. No React or storage here, so it's easy to test.

import { findFood, initFoods } from './foods';
import { formatAmount } from './quantities';
import { addDaysTo, dayId, parseDay } from './plan';
import type { CookEntry, Ingredient, Nutrition, Recipe, StashItem } from './types';

/** Aisles used to group the shopping list, in walking order. */
export const AISLES = ['produce', 'bakery', 'meat', 'dairy', 'pantry', 'spices', 'frozen', 'drinks', 'household', 'other'] as const;
export type Aisle = (typeof AISLES)[number];

export function normAisle(a?: string | null): Aisle {
  const x = (a || '').toLowerCase().trim();
  const hit = AISLES.find((k) => x.startsWith(k));
  return hit ?? 'other';
}

/** "Red Onions " → "red onion", so the same thing matches across recipes. */
export function normName(name: string): string {
  let n = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  // Very light singular form for English words.
  n = n
    .split(' ')
    .map((w) =>
      w.length > 4 && w.endsWith('ies')
        ? w.slice(0, -3) + 'y'
        : w.length > 3 && w.endsWith('oes')
          ? w.slice(0, -2)
          : w.length > 3 && w.endsWith('s') && !w.endsWith('ss')
            ? w.slice(0, -1)
            : w,
    )
    .join(' ');
  return n;
}

/** Convert to a base unit when we can (kg→g, l→ml). */
export function toBase(amount: number | null, unit: string): { amount: number | null; unit: string } {
  const u = unit.trim().toLowerCase().replace(/\.$/, '');
  if (amount == null) return { amount, unit: u };
  switch (u) {
    case 'kg':
      return { amount: amount * 1000, unit: 'g' };
    case 'l':
    case 'litre':
    case 'liter':
      return { amount: amount * 1000, unit: 'ml' };
    case 'dl':
      return { amount: amount * 100, unit: 'ml' };
    case 'cl':
      return { amount: amount * 10, unit: 'ml' };
    case 'gram':
    case 'grams':
      return { amount, unit: 'g' };
    default:
      return { amount, unit: u };
  }
}

const COUNT_UNITS = new Set(['', 'pc', 'pcs', 'piece', 'pieces', 'ks', 'kus', 'kusy', 'kusu', 'x', 'whole', 'can', 'cans', 'tin', 'tins', 'plechovka', 'plechovky', 'plechovek', 'konzerva', 'konzervy']);
const SPOONS: Record<string, number> = {
  tbsp: 15, tablespoon: 15, tablespoons: 15, lzice: 15, 'lžíce': 15, 'lžic': 15,
  tsp: 5, teaspoon: 5, teaspoons: 5, lzicka: 5, 'lžička': 5, 'lžičky': 5, 'lžiček': 5,
  cup: 240, cups: 240, hrnek: 240, hrnky: 240, 'hrnků': 240,
};

/**
 * For comparing amounts only (never stored): pieces in any language count as
 * one unit, spoons and cups become ml, and ml counts as g (close enough for
 * milk, cream, oil and the like).
 */
export function toCompare(amount: number | null, unit: string): { amount: number | null; unit: string } {
  const b = toBase(amount, unit);
  if (b.amount == null) return b;
  if (COUNT_UNITS.has(b.unit)) return { amount: b.amount, unit: 'pcs' };
  const spoon = SPOONS[b.unit];
  if (spoon) return { amount: b.amount * spoon, unit: 'g' };
  if (b.unit === 'ml') return { amount: b.amount, unit: 'g' };
  return b;
}

/** Nicer display: 1500 g → 1.5 kg. */
export function prettyUnit(amount: number | null, unit: string): { amount: number | null; unit: string } {
  if (amount == null) return { amount, unit };
  if (unit === 'g' && amount >= 1000) return { amount: amount / 1000, unit: 'kg' };
  if (unit === 'ml' && amount >= 1000) return { amount: amount / 1000, unit: 'l' };
  return { amount, unit };
}

/** Same ingredient? Same name, or the same entry in the food dictionary. */
export function sameThing(a: { name: string; unit: string }, b: { name: string; unit: string }): boolean {
  if (normName(a.name) === normName(b.name)) return true;
  initFoods(normName);
  const fa = findFood(a.name);
  return !!fa && fa === findFood(b.name);
}

/** Ingredients as you'd cook them right now: My version (if on) and chosen swaps. */
export function effectiveIngredients(r: Recipe): { list: Ingredient[]; swapped: Set<number> } {
  const useMine = !!(r.myVersion && r.useMyVersion);
  const base = useMine ? r.myVersion!.ingredients : r.ingredients;
  const swapped = new Set<number>();
  if (useMine) return { list: base, swapped };
  const list = base.map((ing, i) => {
    const pick = r.activeSwaps?.[String(i)];
    const opt = pick != null ? ing.swaps?.[pick] : undefined;
    if (!opt) return ing;
    swapped.add(i);
    return { ...ing, name: opt.name, amount: opt.amount, unit: opt.unit, note: undefined };
  });
  return { list, swapped };
}

/** Your own amounts for single ingredients (index → multiplier), e.g. more meat. */
export type Adjust = Record<number, number>;

export function withAdjust(list: Ingredient[], adj: Adjust | undefined): Ingredient[] {
  if (!adj) return list;
  return list.map((x, i) => (adj[i] && x.amount != null ? { ...x, amount: x.amount * adj[i] } : x));
}

/** Key for an ingredient's per-unit nutrition. */
export function unitKey(ing: { name: string; unit: string }): string {
  return `${normName(ing.name)}|${ing.unit.trim().toLowerCase()}`;
}

/**
 * Nutrition per serving after your own amounts: adds (or takes off) what the
 * changed ingredients bring, using the per-unit estimates we have.
 */
export function adjustNutrition(
  n: Nutrition | null,
  list: Ingredient[],
  adj: Adjust | undefined,
  baseServings: number,
  perUnit: Record<string, Nutrition> | undefined,
): Nutrition | null {
  if (!n || !adj) return n;
  const out = { ...n, fibre: n.fibre ?? 0 };
  for (const [k, mult] of Object.entries(adj)) {
    const ing = list[Number(k)];
    const u = ing && perUnit?.[unitKey(ing)];
    if (!ing?.amount || !u) continue;
    const extra = (ing.amount * (mult - 1)) / Math.max(baseServings, 0.01);
    out.kcal += u.kcal * extra;
    out.protein += u.protein * extra;
    out.carbs += u.carbs * extra;
    out.fat += u.fat * extra;
    out.fibre += (u.fibre ?? 0) * extra;
  }
  for (const key of ['kcal', 'protein', 'carbs', 'fat', 'fibre'] as const) out[key] = Math.max(0, out[key]);
  return out;
}

/** Servings the recipe makes, following "My version" when it's on. */
export function servingsOf(r: Recipe): number {
  return (r.myVersion && r.useMyVersion ? r.myVersion.servings : undefined) || r.servings || 1;
}

export function stepsFor(r: Recipe) {
  return r.myVersion && r.useMyVersion ? r.myVersion.steps : r.steps;
}

// ---- Spices ----
// Nobody weighs spices, so they have no amount in the Stash. Each cook that
// uses one takes a "use" off a hidden guess, and when it gets low the Stash
// says it might be running low. You confirm it's fine or put it on the list.

/** How many cooks a jar of spice is guessed to last. */
export const SPICE_USES = 12;
/** Uses left when we start saying it might be low. */
export const SPICE_LOW = 3;

export function isSpice(x: { name: string; aisle?: string | null }): boolean {
  return normAisle(x.aisle) === 'spices' || guessAisle(x.name) === 'spices';
}

/** Find what you have in the stash for an ingredient. */
export function findInStash(stash: StashItem[], ing: { name: string; unit: string }): StashItem | undefined {
  return stash.find((s) => s.where === 'stash' && !s.deleted && sameThing(s, ing));
}

export interface GrabPlan {
  /** New or changed shopping list items. */
  items: StashItem[];
  /** How many ingredients were skipped because you have them. */
  skipped: number;
  added: number;
}

/**
 * Add a recipe's ingredients to the shopping list. Things you already have
 * enough of are skipped; things on the list already get their amounts added.
 */
export function planGrab(
  all: StashItem[],
  recipe: Recipe,
  ingredients: Ingredient[],
  factor: number,
  now: number,
  makeId: () => string,
  /** Which list new items go on: a family id, or null for your own. */
  target: { family: string | null; by?: string } = { family: null },
): GrabPlan {
  const items: StashItem[] = [];
  const onList = (s: StashItem) => (s.family ?? null) === target.family;
  let skipped = 0;
  let added = 0;
  const live = all.filter((s) => !s.deleted);
  for (const ing of ingredients) {
    const spice = isSpice(ing);
    const need = toBase(ing.amount == null || spice ? null : ing.amount * factor, spice ? '' : ing.unit);
    const have = findInStash(live, ing);
    let missing = need.amount;
    if (have && spice) {
      skipped++;
      continue;
    }
    if (have) {
      const h = toCompare(have.amount, have.unit);
      const nc = toCompare(need.amount, need.unit);
      if (need.amount == null || nc.amount == null || h.amount == null || h.unit !== nc.unit) {
        // Can't compare (e.g. "to taste" or different units): having some is enough.
        skipped++;
        continue;
      }
      const short = nc.amount - h.amount;
      if (short <= 0.0001) {
        skipped++;
        continue;
      }
      // What's missing, in the recipe's own unit.
      missing = nc.amount > 0 ? (need.amount * short) / nc.amount : need.amount;
    }
    const src = { recipeId: recipe.id, title: recipe.title };
    const pending = items.find((x) => sameThing(x, ing)) ?? live.find((s) => s.where === 'grab' && onList(s) && sameThing(s, ing));
    if (pending) {
      const p = toBase(pending.amount, pending.unit);
      const sameUnit = p.unit === need.unit;
      const next: StashItem = {
        ...pending,
        amount: sameUnit && p.amount != null && missing != null ? p.amount + missing : p.amount ?? missing,
        unit: sameUnit ? need.unit : p.unit,
        sources: [...(pending.sources ?? []).filter((s) => s.recipeId !== recipe.id), src],
        updatedAt: now,
      };
      const idx = items.findIndex((x) => x.id === pending.id);
      if (idx >= 0) items[idx] = next;
      else items.push(next);
    } else {
      items.push({
        id: makeId(),
        updatedAt: now,
        name: ing.name,
        amount: missing,
        unit: need.unit,
        aisle: normAisle(ing.aisle),
        where: 'grab',
        sources: [src],
        extra: 0,
        addedAt: now,
        ...(target.family ? { family: target.family, addedBy: target.by } : {}),
      });
    }
    added++;
  }
  return { items, skipped, added };
}

/** Step for the −/+ buttons on the shopping list, by unit. */
export function stepFor(unit: string): number {
  const u = unit.toLowerCase();
  if (u === 'g' || u === 'ml') return 100;
  return 1;
}

/** Items changed by taking the used ingredients out of the stash. */
export function planUse(all: StashItem[], used: Ingredient[], factor: number, now: number): StashItem[] {
  const changed: StashItem[] = [];
  for (const ing of used) {
    const have = findInStash(all, ing);
    if (!have) continue;
    if (isSpice(ing) || isSpice(have)) {
      const uses = Math.max(0, (have.uses ?? SPICE_USES) - 1);
      changed.push({ ...have, amount: null, uses, low: uses <= SPICE_LOW ? true : have.low, updatedAt: now });
      continue;
    }
    const hb = toBase(have.amount, have.unit);
    const h = toCompare(have.amount, have.unit);
    const n = toCompare(ing.amount == null ? null : ing.amount * factor, ing.unit);
    if (hb.amount == null || h.amount == null || n.amount == null || h.unit !== n.unit || h.amount <= 0) continue;
    // Keep the Stash's own unit: take off the same share of it.
    const left = Math.max(0, hb.amount * (1 - n.amount / h.amount));
    changed.push({
      ...have,
      amount: left < 0.0001 ? 0 : Math.round(left * 1000) / 1000,
      unit: hb.unit,
      low: left <= 0 ? true : have.low,
      deleted: left <= 0,
      updatedAt: now,
    });
  }
  return changed;
}

// ---- Cooked leftovers ----

/** Days a cooked dish keeps in the fridge. */
export const FRIDGE_DAYS = 3;
/** Days it keeps in the freezer. */
export const FREEZER_DAYS = 90;

export function portionsLeft(c: CookEntry): number {
  const later = (c.eats ?? []).reduce((a, e) => a + e.portions, 0);
  return Math.max(0, Math.round((c.servingsMade - c.portionsEaten - later) * 100) / 100);
}

/** Time left before it should be eaten, in ms (negative = past). */
export function eatByLeft(c: CookEntry, now: number): number {
  if (c.frozen) return (c.frozenAt ?? c.cookedAt) + FREEZER_DAYS * 86400000 - now;
  // Thawed food: one more day in the fridge from the thaw.
  const days = c.keepsDays ?? FRIDGE_DAYS;
  const start = c.thawedAt ? c.thawedAt - (days - 1) * 86400000 : c.cookedAt;
  return start + days * 86400000 - now;
}

export function leftovers(cooks: CookEntry[], now: number): CookEntry[] {
  return cooks
    .filter((c) => !c.cleared && portionsLeft(c) > 0 && eatByLeft(c, now) > -2 * 86400000)
    .sort((a, b) => eatByLeft(a, now) - eatByLeft(b, now));
}

/** "200 g flour", "2 onions", "milk 1 l" → amount, unit, name. */
export function parseItemText(text: string): { name: string; amount: number | null; unit: string } {
  const t = text.trim().replace(/,/g, '.');
  const UNITS = 'kg|g|mg|l|ml|dl|cl|tbsp|tsp|cups?|pcs?|pieces?|cans?|packs?|ks|bal|balení';
  const front = t.match(new RegExp(`^(\\d+(?:\\.\\d+)?)\\s*(${UNITS})?\\.?\\s+(.+)$`, 'i'));
  if (front) return { amount: Number(front[1]), unit: (front[2] || '').toLowerCase(), name: front[3].trim() };
  const back = t.match(new RegExp(`^(.+?)\\s+(\\d+(?:\\.\\d+)?)\\s*(${UNITS})?\\.?$`, 'i'));
  if (back) return { amount: Number(back[2]), unit: (back[3] || '').toLowerCase(), name: back[1].trim() };
  return { name: t, amount: null, unit: '' };
}

/** Put an item into the stash, adding to what's there when it's the same thing. */
export function mergeIntoStash(
  all: StashItem[],
  item: { name: string; amount: number | null; unit: string; aisle: string; productId?: string | null; family?: string | null; addedBy?: string },
  now: number,
  makeId: () => string,
): StashItem {
  const have = findInStash(
    all.filter((s) => (s.family ?? null) === (item.family ?? null)),
    item,
  );
  if (isSpice(item)) {
    // A new jar: no amount, a fresh guess of how long it lasts.
    const base: StashItem = have ?? {
      id: makeId(),
      updatedAt: now,
      name: item.name,
      amount: null,
      unit: '',
      aisle: 'spices',
      where: 'stash',
      productId: item.productId ?? null,
      addedAt: now,
      ...(item.family ? { family: item.family, addedBy: item.addedBy } : {}),
    };
    return { ...base, amount: null, unit: '', uses: SPICE_USES, low: false, updatedAt: now };
  }
  const add = toBase(item.amount, item.unit);
  if (have) {
    const h = toBase(have.amount, have.unit);
    // Same kind of unit (e.g. "2 eggs" and "6 ks"): add it in the Stash's unit.
    const hc = toCompare(1, h.unit);
    const ac = toCompare(item.amount, item.unit);
    const inHave = ac.amount != null && hc.amount && hc.unit === ac.unit ? ac.amount / hc.amount : null;
    const sum = h.amount != null && inHave != null ? Math.round((h.amount + inHave) * 1000) / 1000 : h.amount ?? add.amount;
    return { ...have, amount: sum, unit: h.amount != null ? h.unit : add.unit, low: false, updatedAt: now };
  }
  return {
    id: makeId(),
    updatedAt: now,
    name: item.name,
    amount: add.amount,
    unit: add.unit,
    aisle: normAisle(item.aisle),
    where: 'stash',
    productId: item.productId ?? null,
    addedAt: now,
    ...(item.family ? { family: item.family, addedBy: item.addedBy } : {}),
  };
}

export function amountText(amount: number | null, unit: string): string {
  if (amount == null) return '';
  const p = prettyUnit(amount, unit);
  return [formatAmount(p.amount ?? 0, p.unit) || '0', p.unit].filter(Boolean).join(' ');
}

const AISLE_WORDS: [Aisle, string[]][] = [
  ['spices', ['salt', 'black pepper', 'cumin', 'oregano', 'basil', 'cinnamon', ' sul ', 'kmin', 'skorice', 'bazalk', 'cerny pepr']],
  ['dairy', ['milk', 'cream', 'cheese', 'yogurt', 'yoghurt', 'butter', 'egg', 'skyr', 'mleko', 'smetan', 'syr', 'jogurt', 'maslo', 'vejce', 'tvaroh']],
  ['meat', ['chicken', 'beef', 'pork', 'ham', 'bacon', 'fish', 'salmon', 'tuna', 'mince', 'steak', 'kure', 'hovezi', 'veprov', 'sunka', 'slanin', 'ryb', 'losos', 'maso']],
  ['produce', ['onion', 'garlic', 'tomato', 'potato', 'carrot', 'pepper', 'apple', 'banana', 'lemon', 'salad', 'lettuce', 'spinach', 'cibul', 'cesnek', 'rajc', 'brambor', 'mrkev', 'paprik', 'jablk', 'banan', 'citron', 'salat', 'spenat', 'okurk', 'cucumber', 'melon', 'meloun']],
  ['bakery', ['bread', 'roll', 'bun', 'tortilla', 'chleb', 'rohlik', 'housk', 'bageta']],
  ['drinks', ['juice', 'water', 'coffee', 'tea', 'beer', 'wine', 'dzus', 'voda', 'kava', 'caj', 'pivo', 'vino']],
  ['frozen', ['frozen', 'ice cream', 'mrazen', 'zmrzlin']],
  ['pantry', ['pasta', 'rice', 'flour', 'sugar', 'oil', 'oats', 'beans', 'lentil', 'can', 'tomato paste', 'testovin', 'ryze', 'mouk', 'cukr', 'olej', 'vlocky', 'fazol', 'cocka']],
];

/** Things you buy that aren't food: they go on the shopping list but never into the Stash. */
const HOUSEHOLD_WORDS = [
  'shampoo', 'conditioner', 'shower gel', 'body wash', 'soap', 'toothpaste', 'toothbrush', 'dental floss', 'mouthwash',
  'deodorant', 'toilet paper', 'toilet roll', 'paper towel', 'kitchen roll', 'tissue', 'napkin', 'detergent',
  'washing powder', 'washing liquid', 'fabric softener', 'dish soap', 'washing up liquid', 'dishwasher tablet',
  'bin bag', 'trash bag', 'garbage bag', 'sponge', 'cleaner', 'bleach', 'kitchen foil', 'aluminium foil',
  'aluminum foil', 'baking paper', 'cling film', 'razor', 'shaving', 'cotton pad', 'battery', 'batterie', 'light bulb',
  'sampon', 'kondicioner', 'sprchovy gel', 'mydlo', 'zubni past', 'zubni kartac', 'kartacek na zub', 'ustni vod',
  'deodorant', 'toaletni papir', 'papirove uterk', 'kapesnik', 'ubrousk', 'praci prasek', 'praci gel', 'avivaz',
  'prostredek na nadobi', 'tablety do mycky', 'pytle na odpad', 'pytel na odpad', 'houbick', 'cistic', 'savo',
  'alobal', 'pecici papir', 'peci papir', 'potravinova foli', 'holici', 'odlicovaci tampon', 'baterie', 'zarovk',
];

export function isHousehold(x: { name: string; aisle?: string | null }): boolean {
  return normAisle(x.aisle) === 'household';
}

/** Best guess of the aisle for something typed by hand. */
export function guessAisle(name: string): Aisle {
  initFoods(normName);
  // Before the food dictionary, so "zubní pasta" isn't taken for pasta.
  const h = ' ' + normName(name) + ' ';
  if (HOUSEHOLD_WORDS.some((w) => h.includes(' ' + normName(w)))) return 'household';
  const food = findFood(name);
  if (food) return food.aisle;
  const n = ' ' + normName(name) + ' ';
  for (const [aisle, words] of AISLE_WORDS) if (words.some((w) => n.includes(w))) return aisle;
  return 'other';
}

/** How much of an ingredient you have: 'all', 'some' or 'none'. */
export function haveStatus(stash: StashItem[], ing: Ingredient, factor: number): 'all' | 'some' | 'none' {
  const have = findInStash(stash, ing);
  if (!have) return 'none';
  if (isSpice(ing)) return 'all';
  const h = toCompare(have.amount, have.unit);
  const need = toCompare(ing.amount == null ? null : ing.amount * factor, ing.unit);
  if (h.amount == null || need.amount == null || h.unit !== need.unit) return 'all';
  return h.amount + 0.0001 >= need.amount ? 'all' : h.amount > 0 ? 'some' : 'none';
}

/** How long leftovers of a dish keep in the fridge: your setting, or a guess. */
export function keepsDaysFor(r: { title: string; tags?: string[]; ingredients?: { name: string }[]; keepsDays?: number | null }): number {
  if (r.keepsDays) return r.keepsDays;
  const text = normName([r.title, ...(r.tags ?? []), ...(r.ingredients ?? []).slice(0, 6).map((i) => i.name)].join(' '));
  // Fish and seafood, and cooked rice, are best eaten within 1–2 days.
  if (/fish|salmon|tuna|cod|shrimp|prawn|seafood|mussel|ryb|losos|tunak|treska|krevet|plod.? more/.test(text)) return 2;
  if (/\brice\b|rizot|risotto|ryz/.test(text)) return 2;
  // Soups, stews and curries keep a bit longer.
  if (/soup|stew|curry|chili|goulash|polevk|gulas|gulas|omacka|dusen/.test(text)) return 4;
  return FRIDGE_DAYS;
}

// ---- Use-by dates ----

/** Days until the use-by day: 0 = today, 1 = tomorrow, negative = past it. */
export function daysToUseBy(useBy: string, now = new Date()): number {
  const a = parseDay(dayId(now)).getTime();
  return Math.round((parseDay(useBy).getTime() - a) / 86400000);
}

/** The use-by day `n` days from today. */
export function useByIn(n: number, now = new Date()): string {
  return dayId(addDaysTo(now, n));
}

// ---- What can I cook now? ----

export interface CookNow {
  recipe: Recipe;
  /** Ingredients you don't have (or not enough of). */
  missing: number;
  /** Ingredients you have that should be used up within 2 days. */
  soon: number;
}

/** Your recipes, those you have the most for first; ones that use up food going off win ties. */
export function cookNow(recipes: Recipe[], stash: StashItem[], now = new Date()): CookNow[] {
  const live = stash.filter((s) => s.where === 'stash' && !s.deleted);
  const out: CookNow[] = [];
  for (const recipe of recipes) {
    if (recipe.deleted) continue;
    let missing = 0;
    let soon = 0;
    for (const ing of effectiveIngredients(recipe).list) {
      // "To taste" bits like water or salt don't decide anything.
      if (ing.amount == null && !findInStash(live, ing)) continue;
      const have = haveStatus(live, ing, 1);
      if (have !== 'all') missing++;
      const item = have !== 'none' ? findInStash(live, ing) : undefined;
      if (item?.useBy && daysToUseBy(item.useBy, now) <= 2) soon++;
    }
    out.push({ recipe, missing, soon });
  }
  return out.sort((a, b) => a.missing - b.missing || b.soon - a.soon);
}

/**
 * Stash items a cook used but whose amount we can't work out (no amount, or a
 * unit we can't compare), so you can say whether they're used up.
 */
export function unclearUse(all: StashItem[], used: Ingredient[]): StashItem[] {
  const out: StashItem[] = [];
  for (const ing of used) {
    if (isSpice(ing)) continue;
    const have = findInStash(all, ing);
    if (!have || isSpice(have) || out.some((x) => x.id === have.id)) continue;
    const h = toCompare(have.amount, have.unit);
    const n = toCompare(ing.amount, ing.unit);
    if (h.amount == null || n.amount == null || h.unit !== n.unit) out.push(have);
  }
  return out;
}
