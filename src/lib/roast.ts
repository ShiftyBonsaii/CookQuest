// The playful line under a meal eaten out, in the app's language.
import { translate, type Lang, type TKey } from './i18n';
import type { LogEntry, OutPlace } from './types';

const PLACES: OutPlace[] = ['restaurant', 'fastfood', 'cafe', 'takeaway', 'snack'];

/** One of the app's built-in lines (in either language)? */
export function isBuiltInRoast(s: string): boolean {
  return (['en', 'cs'] as Lang[]).some((l) => PLACES.some((p) => translate(l, `roast.${p}` as TKey) === s));
}

export function roastText(m: { place?: LogEntry['place']; roast?: string; roasts?: LogEntry['roasts'] }, lang: Lang): string {
  const own = m.roasts?.[lang];
  if (own) return own;
  if (m.roast && !isBuiltInRoast(m.roast)) return m.roast;
  return m.place ? translate(lang, `roast.${m.place}` as TKey) : '';
}
