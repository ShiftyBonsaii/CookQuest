// Free product lookup by barcode from Open Food Facts (no key needed).

import { Platform } from 'react-native';
import type { Aisle } from './stash';
import type { Nutrition } from './types';

export interface FoundProduct {
  name: string;
  brand: string;
  amount: number | null;
  unit: string;
  aisle: Aisle;
  nutrition: Nutrition | null;
  imageUrl: string | null;
}

function guessAisle(tags: string[]): Aisle {
  const has = (...words: string[]) => tags.some((t) => words.some((w) => t.includes(w)));
  if (has('frozen')) return 'frozen';
  if (has('beverage', 'drink', 'water', 'juice')) return 'drinks';
  if (has('dair', 'milk', 'cheese', 'yogurt', 'egg')) return 'dairy';
  if (has('meat', 'fish', 'seafood', 'poultr')) return 'meat';
  if (has('bread', 'bakery', 'pastr')) return 'bakery';
  if (has('fruit', 'vegetable', 'fresh')) return 'produce';
  if (has('spice', 'condiment', 'herb')) return 'spices';
  return 'pantry';
}

function parseQuantity(q: string): { amount: number | null; unit: string } {
  const m = q.replace(',', '.').match(/(\d+(?:\.\d+)?)\s*(kg|g|ml|cl|l)\b/i);
  if (!m) return { amount: null, unit: '' };
  return { amount: Number(m[1]), unit: m[2].toLowerCase() };
}

/** Look up a barcode. Returns null when the product isn't in the database. */
export async function lookupBarcode(code: string): Promise<FoundProduct | null> {
  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,generic_name,brands,quantity,nutriments,image_front_small_url,categories_tags`;
  const res = await fetch(url, { headers: Platform.OS === 'web' ? {} : { 'User-Agent': 'CookQuest/1.0 (Android app)' } });
  if (!res.ok) return null;
  const data = await res.json();
  if (data?.status !== 1 || !data.product) return null;
  const p = data.product;
  const n = p.nutriments ?? {};
  const num = (v: unknown) => (typeof v === 'number' ? Math.round(v * 10) / 10 : typeof v === 'string' && v ? Number(v) || 0 : 0);
  const q = parseQuantity(String(p.quantity ?? ''));
  return {
    name: String(p.product_name || p.generic_name || '').trim(),
    brand: String(p.brands || '').split(',')[0].trim(),
    amount: q.amount,
    unit: q.unit,
    aisle: guessAisle(Array.isArray(p.categories_tags) ? p.categories_tags : []),
    nutrition:
      n['energy-kcal_100g'] != null
        ? {
            kcal: Math.round(num(n['energy-kcal_100g'])),
            protein: num(n.proteins_100g),
            carbs: num(n.carbohydrates_100g),
            fat: num(n.fat_100g),
            fibre: num(n.fiber_100g),
          }
        : null,
    imageUrl: p.image_front_small_url || null,
  };
}
