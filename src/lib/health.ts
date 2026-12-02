// Android Health Connect: read workouts (and the calories they burned) that
// your watch, Strava, Samsung Health etc. saved, and turn them into workout
// logs. The web version uses health.web.ts instead, which does nothing.

import {
  ExerciseType,
  SdkAvailabilityStatus,
  aggregateRecord,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  openHealthConnectSettings,
  readRecords,
  requestPermission,
} from 'react-native-health-connect';
import type { LogEntry } from './types';

export const HEALTH_SUPPORTED = true;

const PERMISSIONS = [
  { accessType: 'read', recordType: 'ExerciseSession' },
  { accessType: 'read', recordType: 'ActiveCaloriesBurned' },
] as const;

export type HealthStatus = 'ready' | 'needs-permission' | 'not-installed' | 'update-needed';

async function init(): Promise<HealthStatus> {
  const sdk = await getSdkStatus();
  if (sdk === SdkAvailabilityStatus.SDK_UNAVAILABLE) return 'not-installed';
  if (sdk === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return 'update-needed';
  await initialize();
  return 'ready';
}

export async function healthStatus(): Promise<HealthStatus> {
  const s = await init();
  if (s !== 'ready') return s;
  const granted = await getGrantedPermissions();
  return granted.some((p) => p.recordType === 'ExerciseSession') ? 'ready' : 'needs-permission';
}

export async function connectHealth(): Promise<HealthStatus> {
  const s = await init();
  if (s !== 'ready') return s;
  const granted = await requestPermission([...PERMISSIONS]);
  return granted.some((p) => p.recordType === 'ExerciseSession') ? 'ready' : 'needs-permission';
}

export function openHealthSettings() {
  openHealthConnectSettings();
}

function sportFor(type: number): string {
  const T = ExerciseType;
  switch (type) {
    case T.RUNNING:
    case T.RUNNING_TREADMILL:
      return 'running';
    case T.BIKING:
    case T.BIKING_STATIONARY:
      return 'cycling';
    case T.WALKING:
    case T.HIKING:
      return 'walking';
    case T.SWIMMING_POOL:
    case T.SWIMMING_OPEN_WATER:
      return 'swimming';
    case T.STRENGTH_TRAINING:
    case T.WEIGHTLIFTING:
    case T.CALISTHENICS:
      return 'gym';
    case T.HIGH_INTENSITY_INTERVAL_TRAINING:
    case T.YOGA:
    case T.PILATES:
    case T.STRETCHING:
      return 'home';
    case T.SOCCER:
    case T.BASKETBALL:
    case T.TENNIS:
    case T.VOLLEYBALL:
    case T.BADMINTON:
    case T.ICE_HOCKEY:
      return 'sport';
    default:
      return 'other';
  }
}

/** Workouts from the last `days` days, as workout logs with stable ids (no duplicates). */
export async function readWorkouts(days: number, estimate: (sport: string, minutes: number) => number): Promise<LogEntry[]> {
  const start = new Date(Date.now() - days * 86400000).toISOString();
  const { records } = await readRecords('ExerciseSession', { timeRangeFilter: { operator: 'after', startTime: start } });
  const out: LogEntry[] = [];
  for (const r of records) {
    const from = new Date(r.startTime).getTime();
    const to = new Date(r.endTime).getTime();
    const minutes = Math.max(1, Math.round((to - from) / 60000));
    const sport = sportFor(r.exerciseType);
    let kcal = 0;
    try {
      const agg = await aggregateRecord({
        recordType: 'ActiveCaloriesBurned',
        timeRangeFilter: { operator: 'between', startTime: r.startTime, endTime: r.endTime },
      });
      kcal = Math.round(agg.ACTIVE_CALORIES_TOTAL?.inKilocalories ?? 0);
    } catch {
      kcal = 0;
    }
    out.push({
      id: `hc-${r.metadata?.id ?? `${from}`}`,
      updatedAt: Date.now(),
      at: from,
      type: 'workout',
      sport,
      minutes,
      effort: 'medium',
      kcalBurned: kcal || estimate(sport, minutes),
      source: 'health',
      title: r.title,
    });
  }
  return out;
}
