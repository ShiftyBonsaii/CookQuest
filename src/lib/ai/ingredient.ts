// Nutrition of single ingredients, so changing one amount can change the calories.

import type { AISettings, Nutrition } from '../types';
import { toNumber } from './extract';
import { getProvider, parseJsonReply } from './provider';

/** Nutrition for ONE unit of each ingredient (1 g, 1 ml, 1 pcs…), in the same order. */
export async function ingredientNutrition(items: { name: string; amount: number; unit: string }[], ai: AISettings): Promise<(Nutrition | null)[]> {
  const reply = await getProvider(ai).generate({
    quick: true,
    system: [
      'You estimate the nutrition of raw cooking ingredients, using typical values.',
      'For each ingredient, give the nutrition of exactly the amount listed.',
      'Reply with JSON only: {"items": [{"kcal": number, "protein": number, "carbs": number, "fat": number, "fibre": number}]} in the same order.',
    ].join('\n'),
    prompt: items.map((x, i) => `${i + 1}. ${x.amount} ${x.unit} ${x.name}`.replace(/\s+/g, ' ')).join('\n'),
  });
  const raw = parseJsonReply<{ items?: unknown[] }>(reply);
  return items.map((x, i) => {
    const r = (raw.items ?? [])[i] as Record<string, unknown> | undefined;
    const kcal = r ? toNumber(r.kcal) : null;
    if (!r || kcal == null || !(x.amount > 0)) return null;
    const per = (v: unknown) => (toNumber(v) ?? 0) / x.amount;
    return { kcal: kcal / x.amount, protein: per(r.protein), carbs: per(r.carbs), fat: per(r.fat), fibre: per(r.fibre) };
  });
}
