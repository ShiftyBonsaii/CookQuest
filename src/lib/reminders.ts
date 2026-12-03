// Phone reminders (Android only, all off by default). They're plain local
// notifications: every time your data changes, the app clears its reminders
// and schedules the next few days again from what it knows now.

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { cookingStreak } from './game';
import { translate, type Lang } from './i18n';
import { addDaysTo, dayId, plansFor } from './plan';
import { eatByLeft, leftovers } from './stash';
import { showFoodName } from './foods';
import type { CookEntry, LocalPrefs, PlanEntry, Recipe, StashItem } from './types';

const CHANNEL = 'reminders';
export const REMINDERS_SUPPORTED = Platform.OS === 'android' || Platform.OS === 'ios';

Notifications.setNotificationHandler?.({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

/** Asks for permission. Returns false when the person said no. */
export async function allowReminders(): Promise<boolean> {
  if (!REMINDERS_SUPPORTED) return false;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const now = await Notifications.getPermissionsAsync();
  if (now.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

/** Today's date at the given hour and minute, moved by `days`. */
function at(base: Date, days: number, h: number, m = 0): Date {
  const d = addDaysTo(base, days);
  d.setHours(h, m, 0, 0);
  return d;
}

export interface ReminderInput {
  cooks: CookEntry[];
  plans: PlanEntry[];
  recipes: Recipe[];
  stash: StashItem[];
  prefs: LocalPrefs;
  lang: Lang;
  now?: Date;
}

export interface Planned {
  date: Date;
  title: string;
  body: string;
}

/** Works out which reminders to show in the next few days. */
export function planReminders({ cooks, plans, recipes, stash, prefs, lang, now = new Date() }: ReminderInput): Planned[] {
  const tr = (k: Parameters<typeof translate>[1], v?: Record<string, string | number>) => translate(lang, k, v);
  const on = prefs.reminders ?? {};
  const out: Planned[] = [];
  const t = now.getTime();
  const later = (d: Date) => d.getTime() > t + 60000;

  if (on.leftovers) {
    for (const c of leftovers(cooks, t)) {
      if (c.frozen) continue;
      const end = new Date(t + eatByLeft(c, t));
      if (end.getTime() <= t) continue;
      // The morning of the last good day, or 2 hours before if that's sooner.
      const morning = new Date(end);
      morning.setHours(10, 0, 0, 0);
      const when = morning.getTime() < end.getTime() && later(morning) ? morning : new Date(end.getTime() - 2 * 3600000);
      if (later(when)) out.push({ date: when, title: tr('remind.leftTitle', { name: c.recipeTitle }), body: tr('remind.leftBody') });
    }
    // Stash food that goes off tomorrow: one reminder a day, at 10:00 the day before.
    for (let d = 0; d <= 3; d++) {
      const day = dayId(addDaysTo(now, d + 1));
      const names = stash.filter((s) => s.where === 'stash' && !s.deleted && s.useBy === day).map((s) => showFoodName(s.name, lang));
      const when = at(now, d, 10);
      if (names.length && later(when)) out.push({ date: when, title: tr('remind.useByTitle', { what: names.slice(0, 3).join(', ') }), body: tr('remind.useByBody') });
    }
  }

  if (on.shopping) {
    for (let d = 1; d <= 3; d++) {
      const day = dayId(addDaysTo(now, d));
      const meals = plansFor(plans, day).filter((p) => p.recipeId && !p.cookId);
      if (!meals.length) continue;
      const names = meals.map((p) => recipes.find((r) => r.id === p.recipeId)?.title ?? p.title).filter(Boolean) as string[];
      const ids = new Set(meals.map((p) => p.recipeId));
      const missing = stash.filter((s) => s.where === 'grab' && !s.deleted && s.sources?.some((x) => ids.has(x.recipeId))).length;
      const when = at(now, d - 1, 19);
      if (!later(when)) continue;
      out.push({
        date: when,
        title: tr('remind.shopTitle', { what: names.join(', ') }),
        body: missing ? tr('remind.shopMissing', { n: missing }) : tr('remind.shopCheck'),
      });
    }
  }

  if (on.streak) {
    const live = cooks.filter((c) => !c.deleted);
    for (let d = 0; d <= 1; d++) {
      const noon = at(now, d, 12).getTime();
      const streak = cookingStreak(live, noon);
      // Still going that day, but gone the day after unless you cook.
      if (streak > 0 && cookingStreak(live, at(now, d + 1, 12).getTime()) === 0) {
        const when = at(now, d, 19, 30);
        if (later(when)) out.push({ date: when, title: tr('remind.streakTitle', { n: streak }), body: tr('remind.streakBody') });
      }
    }
  }
  return out;
}

/** Replaces all scheduled reminders with these. */
export async function scheduleReminders(list: Planned[]): Promise<void> {
  if (!REMINDERS_SUPPORTED) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!list.length) return;
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return;
  for (const r of list) {
    await Notifications.scheduleNotificationAsync({
      content: { title: r.title, body: r.body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.date, channelId: CHANNEL },
    });
  }
}
