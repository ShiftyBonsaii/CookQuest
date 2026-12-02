// Health Connect is Android only; on the web version these do nothing.
import type { LogEntry } from './types';

export const HEALTH_SUPPORTED = false;
export type HealthStatus = 'ready' | 'needs-permission' | 'not-installed' | 'update-needed';
export async function healthStatus(): Promise<HealthStatus> {
  return 'not-installed';
}
export async function connectHealth(): Promise<HealthStatus> {
  return 'not-installed';
}
export function openHealthSettings() {}
export async function readWorkouts(_days: number, _estimate: (sport: string, minutes: number) => number): Promise<LogEntry[]> {
  return [];
}
