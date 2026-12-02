import type { CookEntry, Recipe } from './types';

/**
 * XP needed to go from `level` to `level + 1`. Each level asks a bit more than
 * the one before: level 1 needs 146, level 5 needs 450, level 10 needs 1,100.
 * After level 15 it only grows by 30 per level, so level 100 stays reachable.
 */
export function xpForLevel(level: number): number {
  const l = Math.min(level, 15);
  return 100 + 40 * l + 6 * l * l + 30 * Math.max(0, level - 15);
}

/** Total XP at which `level` starts. */
export function xpToReach(level: number): number {
  let sum = 0;
  for (let l = 1; l < level; l++) sum += xpForLevel(l);
  return sum;
}

export function levelFromXp(totalXp: number) {
  let level = 1;
  let rest = Math.max(0, totalXp);
  while (rest >= xpForLevel(level)) {
    rest -= xpForLevel(level);
    level += 1;
  }
  return { level, into: rest, needed: xpForLevel(level) };
}

/** Returns an i18n key; translate it with useT(). */
export function titleForLevel(level: number): 'level.newbie' | 'level.homecook' | 'level.sous' | 'level.head' | 'level.legend' {
  if (level < 3) return 'level.newbie';
  if (level < 10) return 'level.homecook';
  if (level < 20) return 'level.sous';
  if (level < 35) return 'level.head';
  return 'level.legend';
}

export const REWARDS = {
  addRecipe: { xp: 10, coins: 0 },
  finishCooking: { xp: 50, coins: 30 },
  firstTimeBonus: { xp: 50, coins: 0 },
  eatLeftover: { xp: 10, coins: 5 },
  useUpStash: { xp: 5, coins: 0 },
};

function dayKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/**
 * Cooking streak in days. One rest day between cooks doesn't break it,
 * so cooking every other day still keeps the flame going.
 */
export function cookingStreak(log: CookEntry[], now = Date.now()): number {
  const days = new Set(log.filter((e) => !e.deleted).map((e) => dayKey(e.cookedAt)));
  if (days.size === 0) return 0;
  const DAY = 86400000;
  let cursor = startOfDay(now);
  // Allow today or yesterday to be the latest cook.
  if (!days.has(dayKey(cursor))) {
    cursor -= DAY;
    if (!days.has(dayKey(cursor))) {
      cursor -= DAY;
      if (!days.has(dayKey(cursor))) return 0;
    }
  }
  let streak = 0;
  let gap = 0;
  while (true) {
    if (days.has(dayKey(cursor))) {
      streak += 1 + gap;
      gap = 0;
    } else {
      gap += 1;
      if (gap > 1) break;
    }
    cursor -= DAY;
  }
  return streak;
}

/** ISO-ish week id like "2026-W49" (weeks start Monday). */
export function weekId(ts = Date.now()): string {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const week1 = new Date(d.getFullYear(), 0, 4);
  const n = 1 + Math.round(((d.getTime() - week1.getTime()) / 86400000 - 3 + ((week1.getDay() + 6) % 7)) / 7);
  return `${d.getFullYear()}-W${n}`;
}

export function startOfWeek(ts = Date.now()): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

export interface Quest {
  id: string;
  key: string;
  title: string;
  icon: 'star' | 'flame' | 'book';
  progress: number;
  goal: number;
  xp: number;
  coins: number;
  done: boolean;
}

export function weeklyQuests(recipes: Recipe[], log: CookEntry[], now = Date.now()): Quest[] {
  const wk = weekId(now);
  const since = startOfWeek(now);
  const cooks = log.filter((e) => !e.deleted && e.cookedAt >= since);
  const newCooks = cooks.filter((e) => e.firstTime).length;
  const added = recipes.filter((r) => !r.deleted && r.createdAt >= since).length;
  const make = (key: string, title: string, icon: Quest['icon'], progress: number, goal: number, xp: number, coins: number): Quest => ({
    id: `${wk}:${key}`,
    key,
    title,
    icon,
    progress: Math.min(progress, goal),
    goal,
    xp,
    coins,
    done: progress >= goal,
  });
  return [
    make('new-recipe', 'Cook a new recipe this week', 'star', newCooks, 1, 100, 50),
    make('cook-3', 'Cook 3 times this week', 'flame', cooks.length, 3, 60, 30),
    make('add-2', 'Add 2 recipes this week', 'book', added, 2, 40, 20),
  ];
}
