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
  const days = new Set(log.filter((e) => !e.deleted && !e.side).map((e) => dayKey(e.cookedAt)));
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

export type QuestPeriod = 'daily' | 'weekly' | 'monthly';

export interface Quest {
  id: string;
  key: string;
  period: QuestPeriod;
  icon: 'star' | 'flame' | 'book' | 'leaf' | 'calendar';
  progress: number;
  goal: number;
  xp: number;
  coins: number;
  done: boolean;
  /** When this quest ends (ms). */
  endsAt: number;
}

function startOfDayTs(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function startOfMonth(ts: number): number {
  const d = new Date(ts);
  return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
}

/** Leftover portions eaten since `since`. */
function leftoverEats(log: CookEntry[], since: number): number {
  return log.reduce((n, c) => n + (c.eats ?? []).filter((e) => e.at >= since).length, 0);
}

/**
 * Quests right now: 1 daily, 4 weekly and 2 monthly. They're worked out from
 * your data, and finished ones are paid out automatically (see store.grant).
 */
export function allQuests(recipes: Recipe[], log: CookEntry[], now = Date.now()): Quest[] {
  const cooksAll = log.filter((e) => !e.deleted && !e.side);
  const live = recipes.filter((r) => !r.deleted);
  const day0 = startOfDayTs(now);
  const week0 = startOfWeek(now);
  const month0 = startOfMonth(now);
  const d = new Date(now);
  const dayEnd = day0 + 86400000;
  const weekEnd = week0 + 7 * 86400000;
  const monthEnd = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
  const dayKeyStr = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const monthKey = `${d.getFullYear()}-M${d.getMonth() + 1}`;
  const wk = weekId(now);

  const cooksSince = (t: number) => cooksAll.filter((e) => e.cookedAt >= t);
  const make = (period: QuestPeriod, idPrefix: string, key: string, icon: Quest['icon'], progress: number, goal: number, xp: number, coins: number, endsAt: number): Quest => ({
    id: `${idPrefix}:${key}`,
    key,
    period,
    icon,
    progress: Math.min(progress, goal),
    goal,
    xp,
    coins,
    done: progress >= goal,
    endsAt,
  });

  // The daily quest changes each day.
  const dayNo = Math.floor(day0 / 86400000);
  const daily = [
    make('daily', dayKeyStr, 'day-cook', 'flame', cooksSince(day0).length, 1, 30, 15, dayEnd),
    make('daily', dayKeyStr, 'day-add', 'book', live.filter((r) => r.createdAt >= day0).length, 1, 25, 10, dayEnd),
    make('daily', dayKeyStr, 'day-leftover', 'leaf', leftoverEats(cooksAll, day0) + cooksSince(day0).length, 1, 30, 15, dayEnd),
  ][dayNo % 3];

  const week = cooksSince(week0);
  const month = cooksSince(month0);
  return [
    daily,
    make('weekly', wk, 'new-recipe', 'star', week.filter((e) => e.firstTime).length, 1, 100, 50, weekEnd),
    make('weekly', wk, 'cook-3', 'flame', week.length, 3, 60, 30, weekEnd),
    make('weekly', wk, 'add-2', 'book', live.filter((r) => r.createdAt >= week0).length, 2, 40, 20, weekEnd),
    make('weekly', wk, 'leftovers-2', 'leaf', leftoverEats(cooksAll, week0), 2, 40, 20, weekEnd),
    make('monthly', monthKey, 'month-cook-12', 'calendar', month.length, 12, 300, 150, monthEnd),
    make('monthly', monthKey, 'month-new-4', 'star', month.filter((e) => e.firstTime).length, 4, 250, 120, monthEnd),
  ];
}

/** Kept for older callers: just the weekly ones. */
export function weeklyQuests(recipes: Recipe[], log: CookEntry[], now = Date.now()): Quest[] {
  return allQuests(recipes, log, now).filter((q) => q.period === 'weekly');
}
