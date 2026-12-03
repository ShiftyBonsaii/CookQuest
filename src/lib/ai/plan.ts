// The AI picks meals for the planner from your own saved recipes.

import type { AISettings, MealSlot, Recipe } from '../types';
import { AIError, getProvider, parseJsonReply } from './provider';

export interface PlanPick {
  day: string;
  meal: MealSlot;
  recipeId: string;
  /** Short reason, shown under the suggestion. */
  why?: string;
}

/**
 * Fill `slots` (day + meal) with recipes from `recipes`. `wish` is what you feel
 * like ("something light, lots of protein"). Leftovers and stash items help it
 * pick things that use up food.
 */
export async function aiPlanMeals(opts: {
  recipes: Recipe[];
  slots: { day: string; meal: MealSlot }[];
  wish: string;
  context: string;
  stash: string[];
  leftovers: string[];
  recent: string[];
  ai: AISettings;
  language: string;
}): Promise<PlanPick[]> {
  const { recipes, slots, ai } = opts;
  if (!recipes.length) throw new AIError('plan.needRecipes', 'bad-output');
  if (!slots.length) return [];
  const list = recipes.map((r) => ({
    id: r.id,
    title: r.title,
    tags: r.tags,
    minutes: r.timeMinutes ?? null,
    kcal: r.nutrition?.kcal ?? null,
    protein: r.nutrition?.protein ?? null,
    main: r.ingredients.slice(0, 6).map((i) => i.name),
  }));
  const reply = await getProvider(ai).generate({
    quick: true,
    system: [
      'You plan home meals. Pick ONLY from the recipes listed (use their exact ids). Never invent recipes.',
      'Follow the cook\'s wish first. Then their goal and allergies. Prefer variety: avoid the same recipe twice in 3 days and avoid repeating what they cooked recently.',
      'Breakfast slots should get breakfast-like recipes when there are any; if none fit, skip that slot.',
      'Prefer recipes that use up the listed stash items. Leave a slot out rather than force a bad fit.',
      opts.context,
      `Write "why" in ${opts.language}, under 8 words.`,
      'Reply with JSON only: {"plan": [{"day": "YYYY-MM-DD", "meal": "breakfast" | "lunch" | "dinner", "recipeId": string, "why": string}]}',
    ]
      .filter(Boolean)
      .join('\n'),
    prompt: [
      `My wish: ${opts.wish.trim() || '(nothing special, just a good mix)'}`,
      `Slots to fill: ${JSON.stringify(slots)}`,
      opts.leftovers.length ? `Leftovers to eat soon: ${opts.leftovers.join(', ')}` : '',
      opts.stash.length ? `In my stash: ${opts.stash.slice(0, 60).join(', ')}` : '',
      opts.recent.length ? `Cooked recently: ${opts.recent.join(', ')}` : '',
      `My recipes: ${JSON.stringify(list)}`,
    ]
      .filter(Boolean)
      .join('\n'),
  });
  const raw = parseJsonReply<{ plan?: { day?: unknown; meal?: unknown; recipeId?: unknown; why?: unknown }[] }>(reply);
  const ids = new Set(recipes.map((r) => r.id));
  const wanted = new Set(slots.map((s) => `${s.day}|${s.meal}`));
  const out: PlanPick[] = [];
  for (const p of raw.plan ?? []) {
    if (typeof p.day !== 'string' || typeof p.meal !== 'string' || typeof p.recipeId !== 'string') continue;
    const key = `${p.day}|${p.meal}`;
    if (!ids.has(p.recipeId) || !wanted.has(key)) continue;
    wanted.delete(key);
    out.push({ day: p.day, meal: p.meal as MealSlot, recipeId: p.recipeId, why: typeof p.why === 'string' ? p.why : undefined });
  }
  if (!out.length) throw new AIError('plan.aiNothing', 'bad-output');
  return out;
}
