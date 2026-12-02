// Pulls new workouts from Health Connect when the app opens or comes back
// to the foreground (Android, only after you connect it in Goal & training).
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { workoutKcal } from '../lib/goals';
import { HEALTH_SUPPORTED, readWorkouts } from '../lib/health';
import { useStore } from '../lib/store';

export async function importHealth(importLogs: (e: import('../lib/types').LogEntry[]) => number, weightKg: number | null): Promise<number> {
  const found = await readWorkouts(14, (sport, minutes) => workoutKcal(sport, minutes, 'medium', weightKg));
  return importLogs(found);
}

export function HealthSync() {
  const { ready, prefs, importLogs, profile } = useStore();
  const on = HEALTH_SUPPORTED && ready && !!prefs.healthConnect;
  const weight = profile.body.weightKg;
  useEffect(() => {
    if (!on) return;
    const run = () => importHealth(importLogs, weight).catch(() => {});
    run();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && run());
    return () => sub.remove();
  }, [on, importLogs, weight]);
  return null;
}
