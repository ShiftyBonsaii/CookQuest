import type { T, TKey } from '../i18n';

/** An AI problem the app can explain. `code` is a translation key (aierr.*). */
export class AIError extends Error {
  constructor(
    public code: TKey,
    public kind: 'no-key' | 'bad-key' | 'rate-limit' | 'network' | 'bad-output' | 'other' = 'other',
    public vars?: Record<string, string | number>,
  ) {
    super(code);
  }
}

/** Text to show the person, in the app's language. */
export function errorText(e: unknown, tr: T): string {
  if (e instanceof AIError) return tr(e.code, e.vars);
  return e instanceof Error ? e.message : String(e);
}
