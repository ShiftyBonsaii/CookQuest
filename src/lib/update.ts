// Checks GitHub for a newer Android build of the app, so you can update from
// inside the app instead of going to the release page yourself.

import Constants from 'expo-constants';
import { Platform } from 'react-native';

const RELEASE = 'https://api.github.com/repos/ShiftyBonsaii/CookQuest/releases/tags/android-latest';
export const RELEASE_PAGE = 'https://github.com/ShiftyBonsaii/CookQuest/releases/tag/android-latest';

export interface UpdateInfo {
  version: string;
  /** Direct link to the APK; opening it downloads the file. */
  apkUrl: string;
  /** The newest CHANGELOG section, as plain lines. */
  notes: string[];
}

export function currentVersion(): string {
  return Constants.expoConfig?.version ?? '0.0.0';
}

/** -1, 0 or 1, like a sort: "0.10.0" is newer than "0.9.1". */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((x) => Number(x) || 0);
  const pb = b.split('.').map((x) => Number(x) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d > 0 ? 1 : -1;
  }
  return 0;
}

/** The newer build, or null when you're up to date (or offline, or not on Android). */
export async function checkForUpdate(force = false): Promise<UpdateInfo | null> {
  if (Platform.OS !== 'android' && !force) return null;
  const res = await fetch(RELEASE, { headers: { Accept: 'application/vnd.github+json' } });
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  const data = (await res.json()) as { name?: string; body?: string; assets?: { name: string; browser_download_url: string }[] };
  const version = data.name?.match(/\d+\.\d+\.\d+/)?.[0];
  const apk = data.assets?.find((a) => a.name.endsWith('.apk'));
  if (!version || !apk || compareVersions(version, currentVersion()) <= 0) return null;
  const notes = (data.body ?? '')
    .split('\n')
    .filter((l) => /^\s*-\s/.test(l) || /^\s{2,}\S/.test(l))
    .join('\n')
    .replace(/\n\s{2,}/g, ' ')
    .split('\n')
    .map((l) => l.replace(/^\s*-\s*/, '').replace(/\*\*/g, '').trim())
    .filter(Boolean);
  return { version, apkUrl: apk.browser_download_url, notes };
}
