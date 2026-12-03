// Daily targets from your goal and body, workout calorie estimates, and the
// food log that Stats shows (home cooking, leftovers and eating out).

import type { CookEntry, Goal, GoalType, LogEntry, Nutrition, Profile, Recipe } from './types';

export const GOAL_TYPES: GoalType[] = ['muscle', 'cut', 'lose', 'keep', 'perf', 'own'];
export const SPORTS = ['gym', 'running', 'cycling', 'sport', 'home', 'walking', 'swimming', 'other'] as const;

export interface Targets {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
}

export interface DayTargets {
  rest: Targets;
  /** Null when the goal has no training. */
  training: Targets | null;
  /** False when body details are missing and these are rough defaults. */
  personal: boolean;
}

export function trains(goal: Goal): boolean {
  return goal.type !== 'lose' && goal.daysPerWeek > 0;
}

/** Average extra burn on a training day, used until you log a real workout. */
const TRAINING_EXTRA = 350;

function macros(kcal: number, protein: number, goal: GoalType, trainingDay: boolean): Targets {
  const fatShare = goal === 'perf' && trainingDay ? 0.22 : 0.28;
  const fat = Math.round((kcal * fatShare) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  const fibre = Math.round(Math.max(25, (kcal / 1000) * 14) * (goal === 'lose' ? 1.15 : 1));
  return { kcal: Math.round(kcal / 10) * 10, protein: Math.round(protein), carbs, fat, fibre };
}

/** Work out daily targets (Mifflin-St Jeor + goal adjustments). */
export function dailyTargets(p: Pick<Profile, 'body' | 'goal'>, workoutKcal?: number): DayTargets {
  const { body, goal } = p;
  const personal = !!(body.weightKg && body.heightCm && body.age);
  const w = body.weightKg || 75;
  const h = body.heightCm || 175;
  const a = body.age || 30;
  const sexAdj = body.sex === 'male' ? 5 : body.sex === 'female' ? -161 : -78;
  const bmr = 10 * w + 6.25 * h - 5 * a + sexAdj;
  const maintain = bmr * 1.4; // everyday life without the workouts
  const floor = body.sex === 'male' ? 1500 : 1200;

  let delta = 0;
  let proteinPerKg = 1.4;
  switch (goal.type) {
    case 'muscle':
      delta = 250;
      proteinPerKg = 2.0;
      break;
    case 'cut':
      delta = -450;
      proteinPerKg = 2.0;
      break;
    case 'lose':
      delta = -500;
      proteinPerKg = 1.6;
      break;
    case 'keep':
      delta = 0;
      proteinPerKg = 1.4;
      break;
    case 'perf':
      delta = 0;
      proteinPerKg = 1.6;
      break;
    case 'own':
      delta = goal.ownReading?.kcalDelta ?? 0;
      proteinPerKg = goal.ownReading?.proteinPerKg ?? 1.6;
      break;
  }
  const protein = proteinPerKg * w;
  const restKcal = Math.max(floor, maintain + delta);
  const rest = macros(restKcal, protein, goal.type, false);
  if (!trains(goal)) return { rest, training: null, personal };
  const extra = workoutKcal ?? TRAINING_EXTRA;
  // On a cut, eat back only part of the workout so the deficit stays.
  const eatBack = goal.type === 'cut' ? 0.6 : 1;
  const training = macros(Math.max(floor, restKcal + extra * eatBack), protein + 5, goal.type, true);
  return { rest, training, personal };
}

// ---- Workouts ----

const MET: Record<string, Record<'easy' | 'medium' | 'hard', number>> = {
  gym: { easy: 3.5, medium: 5, hard: 6 },
  running: { easy: 7, medium: 9.8, hard: 11.5 },
  cycling: { easy: 5.5, medium: 7.5, hard: 10 },
  sport: { easy: 5, medium: 7, hard: 9 },
  home: { easy: 3.5, medium: 5, hard: 8 },
  walking: { easy: 3, medium: 3.8, hard: 5 },
  swimming: { easy: 5.5, medium: 7, hard: 9.5 },
  other: { easy: 4, medium: 6, hard: 8 },
};

/** Calories burned on top of resting, from the activity's MET value. */
export function workoutKcal(sport: string, minutes: number, effort: 'easy' | 'medium' | 'hard', weightKg: number | null): number {
  const met = (MET[sport] ?? MET.other)[effort];
  return Math.round(((met - 1) * (weightKg || 75) * minutes) / 60);
}

// ---- Food log ----

export interface Meal {
  id: string;
  at: number;
  title: string;
  /** home = cooked and eaten, leftover = eaten later, out = eating out. */
  kind: 'home' | 'leftover' | 'out';
  portions?: number;
  place?: LogEntry['place'];
  roast?: string;
  roasts?: LogEntry['roasts'];
  nutrition: Nutrition | null;
  logId?: string;
}

function scale(n: Nutrition | null | undefined, f: number): Nutrition | null {
  if (!n) return null;
  return {
    kcal: Math.round(n.kcal * f),
    protein: Math.round(n.protein * f),
    carbs: Math.round(n.carbs * f),
    fat: Math.round(n.fat * f),
    fibre: Math.round((n.fibre ?? 0) * f),
  };
}

function perServing(c: CookEntry, recipes: Recipe[]): Nutrition | null {
  if (c.nutrition) return c.nutrition;
  const r = recipes.find((x) => x.id === c.recipeId);
  const n = r?.nutrition;
  if (n) return n;
  return c.kcalPerServing ? { kcal: c.kcalPerServing, protein: 0, carbs: 0, fat: 0, fibre: 0 } : null;
}

/** Everything you ate between `from` and `to` (ms). */
export function mealsBetween(from: number, to: number, cooks: CookEntry[], logs: LogEntry[], recipes: Recipe[]): Meal[] {
  const out: Meal[] = [];
  for (const c of cooks) {
    if (c.deleted) continue;
    const per = perServing(c, recipes);
    if (c.portionsEaten > 0 && !c.hideMeal && c.cookedAt >= from && c.cookedAt < to) {
      out.push({ id: c.id, at: c.cookedAt, title: c.recipeTitle, kind: 'home', portions: c.portionsEaten, nutrition: scale(per, c.portionsEaten) });
    }
    (c.eats ?? []).forEach((e, i) => {
      if (!e.hidden && e.at >= from && e.at < to) {
        out.push({ id: `${c.id}:${i}`, at: e.at, title: c.recipeTitle, kind: 'leftover', portions: e.portions, nutrition: scale(per, e.portions) });
      }
    });
  }
  for (const l of logs) {
    if (l.deleted || l.type !== 'out' || l.at < from || l.at >= to) continue;
    out.push({ id: l.id, at: l.at, title: l.what || '', kind: 'out', place: l.place, roast: l.roast, roasts: l.roasts, nutrition: l.nutrition ?? null, logId: l.id });
  }
  return out.sort((a, b) => a.at - b.at);
}

export function sumNutrition(meals: Meal[]): Targets {
  const s = { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 };
  for (const m of meals) {
    if (!m.nutrition) continue;
    s.kcal += m.nutrition.kcal;
    s.protein += m.nutrition.protein;
    s.carbs += m.nutrition.carbs;
    s.fat += m.nutrition.fat;
    s.fibre += m.nutrition.fibre ?? 0;
  }
  return s;
}

export function workoutsBetween(from: number, to: number, logs: LogEntry[]): LogEntry[] {
  return logs.filter((l) => !l.deleted && l.type === 'workout' && l.at >= from && l.at < to).sort((a, b) => a.at - b.at);
}

export function dayStart(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function addDays(ts: number, n: number): number {
  const d = new Date(ts);
  d.setDate(d.getDate() + n);
  return d.getTime();
}

/** Target for a given day: training-day target when a workout was logged. */
export function targetsForDay(p: Pick<Profile, 'body' | 'goal'>, workouts: LogEntry[]): Targets {
  const burned = workouts.reduce((s, w) => s + (w.kcalBurned ?? 0), 0);
  if (!workouts.length) return dailyTargets(p).rest;
  const t = dailyTargets(p, burned);
  // No training in the goal, but you still worked out: add what you burned.
  if (!t.training) return { ...t.rest, kcal: t.rest.kcal + Math.round(burned * 0.5) };
  return t.training;
}

// ---- What the AI should know about you ----

const GOAL_TEXT: Record<GoalType, string> = {
  muscle: 'build muscle (small calorie surplus, high protein)',
  cut: 'lose fat while training (moderate deficit, high protein)',
  lose: 'lose weight without training (steady deficit, filling food)',
  keep: 'stay healthy (balanced, maintenance calories)',
  perf: 'train for performance (enough carbs around workouts)',
  own: 'their own goal',
};

const STRICT_TEXT = {
  strict: 'They want to stick closely to it: leaner choices and lighter swaps are welcome.',
  balanced: 'Balanced: healthier tweaks now and then, mostly normal food.',
  relaxed: 'They want to eat what they like: keep their usual food, reach the numbers with bigger portions or extras, no diet swaps unless asked.',
};

/** A few lines about the cook for AI prompts (swaps, My version). Empty if nothing set. */
export function cookContext(p: Profile): string {
  const lines: string[] = [];
  const g = p.goal;
  if (g) {
    lines.push(`Goal: ${g.type === 'own' && g.ownText.trim() ? `"${g.ownText.trim()}"` : GOAL_TEXT[g.type]}.`);
    lines.push(STRICT_TEXT[g.strict]);
  }
  const a = p.about;
  if (a?.diet.trim()) lines.push(`Diet: ${a.diet.trim()}.`);
  if (a?.allergies.trim()) lines.push(`Allergies (never suggest these): ${a.allergies.trim()}.`);
  if (a?.dislikes.trim()) lines.push(`Doesn't like: ${a.dislikes.trim()}.`);
  if (a?.kitchen.trim()) lines.push(`Kitchen: ${a.kitchen.trim()}.`);
  return lines.length ? `About the cook:\n${lines.join('\n')}` : '';
}
