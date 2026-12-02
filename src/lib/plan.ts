// Meal planner helpers: local dates, weeks and what's planned when.

import type { MealSlot, PlanEntry } from './types';

export const SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner'];

/** "2026-12-07" for a local date. */
export function dayId(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function parseDay(id: string): Date {
  const [y, m, d] = id.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Monday of the week that `d` is in. */
export function mondayOf(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}

export function addDaysTo(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

/** The 7 day ids of the week starting on `monday`. */
export function weekDays(monday: Date): string[] {
  return Array.from({ length: 7 }, (_, i) => dayId(addDaysTo(monday, i)));
}

const SLOT_ORDER: Record<MealSlot, number> = { breakfast: 0, lunch: 1, dinner: 2, snack: 3 };

export function plansFor(plans: PlanEntry[], day: string): PlanEntry[] {
  return plans.filter((p) => p.day === day).sort((a, b) => SLOT_ORDER[a.meal] - SLOT_ORDER[b.meal]);
}

/** The planned meal to show now: the next one today, by time of day. */
export function upcomingToday(plans: PlanEntry[], now = new Date()): PlanEntry | undefined {
  const today = plansFor(plans, dayId(now)).filter((p) => p.recipeId);
  if (!today.length) return undefined;
  const h = now.getHours();
  const current: MealSlot = h < 10 ? 'breakfast' : h < 15 ? 'lunch' : 'dinner';
  return today.find((p) => SLOT_ORDER[p.meal] >= SLOT_ORDER[current]) ?? today[today.length - 1];
}
