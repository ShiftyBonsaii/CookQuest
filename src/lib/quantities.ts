import type { Ingredient } from './types';

const FRACTIONS: [number, string][] = [
  [0.125, '⅛'],
  [0.25, '¼'],
  [1 / 3, '⅓'],
  [0.5, '½'],
  [2 / 3, '⅔'],
  [0.75, '¾'],
];

/** Units where "1.5" reads better as "1½". */
const COUNT_UNITS = new Set([
  '', 'tbsp', 'tsp', 'cup', 'cups', 'clove', 'cloves', 'piece', 'pieces', 'pc', 'pcs',
  'handful', 'pinch', 'can', 'cans', 'slice', 'slices', 'egg', 'eggs', 'large', 'medium', 'small',
  'whole', 'bunch', 'pack', 'packs', 'sprig', 'sprigs', 'jar', 'head',
  'ks', 'kus', 'kusy', 'kusů', 'lžíce', 'lžic', 'lžička', 'lžičky', 'lžiček', 'stroužek', 'stroužky', 'stroužků',
  'špetka', 'hrst', 'hrsti', 'plechovka', 'plechovky', 'plátek', 'plátky', 'plátků', 'svazek', 'balení', 'hrnek', 'hrnky', 'snítka', 'sklenice', 'hlávka',
]);

/** Tags offered in the recipe editor, per language. */
export const STANDARD_TAGS: Record<'en' | 'cs', string[]> = {
  en: ['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Dessert', 'Drink', 'Quick', 'Vegetarian', 'Vegan', 'High protein', 'Spicy', 'Baking', 'One pot', 'Soup', 'Salad', 'Pasta', 'Rice', 'Chicken', 'Ground beef', 'Pork', 'Fish', 'Contains lactose', 'Contains gluten', 'Contains eggs', 'Contains nuts', 'Lactose free', 'Gluten free'],
  cs: ['Snídaně', 'Oběd', 'Večeře', 'Svačina', 'Dezert', 'Nápoj', 'Rychlé', 'Vegetariánské', 'Veganské', 'Hodně bílkovin', 'Pálivé', 'Pečení', 'Jeden hrnec', 'Polévka', 'Salát', 'Těstoviny', 'Rýže', 'Kuře', 'Mleté hovězí', 'Vepřové', 'Ryba', 'Obsahuje laktózu', 'Obsahuje lepek', 'Obsahuje vejce', 'Obsahuje ořechy', 'Bez laktózy', 'Bez lepku'],
};

/** Units offered in the recipe editor, per language. '' = no unit. */
export const UNIT_CHOICES: Record<'en' | 'cs', string[]> = {
  en: ['pcs', 'g', 'kg', 'ml', 'l', 'tbsp', 'tsp', 'clove', 'pinch', 'handful', 'can', 'pack', 'bunch', 'slice', 'cup', 'sprig', 'jar', 'head'],
  cs: ['ks', 'g', 'kg', 'ml', 'l', 'dl', 'lžíce', 'lžička', 'stroužek', 'špetka', 'hrst', 'plechovka', 'balení', 'svazek', 'plátek', 'hrnek', 'snítka', 'sklenice', 'hlávka'],
};

export function formatAmount(amount: number, unit: string): string {
  if (!isFinite(amount) || amount <= 0) return '';
  const u = unit.trim().toLowerCase();
  if (COUNT_UNITS.has(u) || amount < 10) {
    const whole = Math.floor(amount);
    const frac = amount - whole;
    if (frac < 0.06) return String(whole || amount.toFixed(1));
    if (frac > 0.94) return String(whole + 1);
    for (const [v, s] of FRACTIONS) {
      if (Math.abs(frac - v) < 0.06) return (whole ? String(whole) : '') + s;
    }
    if (amount < 10) return String(Math.round(amount * 10) / 10);
  }
  // Big gram/ml numbers: round to something sensible.
  if (amount >= 100) return String(Math.round(amount / 5) * 5);
  return String(Math.round(amount));
}

export function scaleIngredient(ing: Ingredient, factor: number): string {
  if (ing.amount == null) return ing.note || ing.unit || '';
  const amt = formatAmount(ing.amount * factor, ing.unit);
  return [amt, ing.unit].filter(Boolean).join(' ');
}

/** Parse a user-typed amount like "1 1/2", "½", "0,5" or "200". */
export function parseAmount(text: string): number | null {
  const t = text.trim().replace(',', '.');
  if (!t) return null;
  for (const [v, s] of FRACTIONS) {
    if (t.endsWith(s)) {
      const rest = t.slice(0, -s.length).trim();
      return (rest ? Number(rest) : 0) + v;
    }
  }
  const mixed = t.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const frac = t.match(/^(\d+)\/(\d+)$/);
  if (frac) return Number(frac[1]) / Number(frac[2]);
  const n = Number(t);
  return isFinite(n) ? n : null;
}
