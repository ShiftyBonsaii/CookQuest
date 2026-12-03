import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useLang } from '../lib/i18n';
import { planReminders, REMINDERS_SUPPORTED, scheduleReminders } from '../lib/reminders';
import { useStore } from '../lib/store';

/** Keeps the phone's scheduled reminders in step with your data. Renders nothing. */
export function Reminders() {
  const { ready, cooks, plans, recipes, stash, prefs } = useStore();
  const lang = useLang();
  const on = prefs.reminders ?? {};
  const any = !!(on.leftovers || on.shopping || on.streak);
  useEffect(() => {
    if (!REMINDERS_SUPPORTED || !ready) return;
    const run = () => scheduleReminders(planReminders({ cooks, plans, recipes, stash, prefs, lang })).catch(() => {});
    // Wait a moment so a burst of edits schedules only once.
    const timer = setTimeout(run, 2000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && run());
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, cooks, plans, recipes, stash, lang, any, on.leftovers, on.shopping, on.streak]);
  return null;
}
