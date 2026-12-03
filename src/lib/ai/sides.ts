// The AI suggests side dishes that go with a recipe.

import type { AISettings, Ingredient, Nutrition, Recipe } from '../types';
import { langLine, toNumber } from './extract';
import { AIError, getProvider, parseJsonReply } from './provider';

export interface SideIdea {
  name: string;
  why: string;
  how: string;
  /** For one serving. */
  ingredients: Ingredient[];
  nutrition: Nutrition | null;
}

export async function suggestSides(recipe: Recipe, ai: AISettings, context = '', wish = ''): Promise<SideIdea[]> {
  const main = recipe.ingredients.slice(0, 12).map((i) => i.name).join(', ');
  const reply = await getProvider(ai).generate({
    quick: true,
    system: [
      'You suggest side dishes for a home-cooked main dish.',
      'Give 3 different sides that really go with it (a carb, a vegetable or salad, something else). Skip a side if the dish already has that part.',
      'Keep them simple: few ingredients, under 30 minutes. Amounts are for ONE serving.',
      '"why" is under 8 words. "how" is one or two short sentences.',
      'Estimate nutrition for one serving of the side.',
      'Use units like g, ml, tbsp, tsp, pcs, clove, pinch.',
      langLine(ai, recipe.title),
      context,
      'Reply with JSON only: {"sides": [{"name": string, "why": string, "how": string, "ingredients": [{"name": string, "amount": number | null, "unit": string, "aisle": "produce" | "dairy" | "meat" | "bakery" | "pantry" | "spices" | "frozen" | "drinks" | "other"}], "nutrition": {"kcal": number, "protein": number, "carbs": number, "fat": number, "fibre": number}}]}',
    ]
      .filter(Boolean)
      .join('\n'),
    prompt: [`Main dish: ${recipe.title}`, `Its ingredients: ${main}`, wish.trim() ? `I'd like: ${wish.trim()}` : ''].filter(Boolean).join('\n'),
  });
  const raw = parseJsonReply<{ sides?: unknown[] }>(reply);
  const out: SideIdea[] = [];
  for (const x of raw.sides ?? []) {
    const s = x as Record<string, unknown>;
    if (!s || typeof s.name !== 'string' || !s.name.trim()) continue;
    const ingredients: Ingredient[] = (Array.isArray(s.ingredients) ? s.ingredients : [])
      .map((i) => i as Record<string, unknown>)
      .filter((i) => i && typeof i.name === 'string' && i.name.trim())
      .map((i) => ({
        name: String(i.name).trim(),
        amount: toNumber(i.amount),
        unit: typeof i.unit === 'string' ? i.unit.trim() : '',
        aisle: typeof i.aisle === 'string' ? i.aisle : 'other',
      }));
    const n = (s.nutrition ?? {}) as Record<string, unknown>;
    const kcal = toNumber(n.kcal);
    out.push({
      name: s.name.trim(),
      why: typeof s.why === 'string' ? s.why.trim() : '',
      how: typeof s.how === 'string' ? s.how.trim() : '',
      ingredients,
      nutrition:
        kcal != null
          ? { kcal, protein: toNumber(n.protein) ?? 0, carbs: toNumber(n.carbs) ?? 0, fat: toNumber(n.fat) ?? 0, fibre: toNumber(n.fibre) ?? 0 }
          : null,
    });
  }
  if (!out.length) throw new AIError('side.aiNothing', 'bad-output');
  return out.slice(0, 4);
}
