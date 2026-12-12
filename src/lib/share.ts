// Turning a recipe into something you can send, and back.

import type { Recipe, RecipeDraft } from './types';

/** Where share links point: the web version of the app. */
export const WEB_URL = (process.env.EXPO_PUBLIC_WEB_URL || 'https://mycookquest.netlify.app').replace(/\/+$/, '');

export function shareLink(code: string): string {
  return WEB_URL ? `${WEB_URL}/r/${code}` : `cookquest://r/${code}`;
}

/** The share code in a link someone pasted, or null. */
export function shareCodeIn(text: string): string | null {
  const host = WEB_URL.replace(/^https?:\/\//, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?:cookquest:\\/\\/|${host}\\/|mycookquest\\.netlify\\.app\\/)r\\/([A-HJ-NP-Z2-9]{7})(?![A-Za-z0-9])`, 'i');
  const m = text.match(re);
  return m ? m[1].toUpperCase() : null;
}

/** What gets shared: the recipe itself, not your cooking log, sides or private notes. */
export function sharedCopy(r: Recipe, from: string) {
  return {
    v: 1,
    from: from.trim() || undefined,
    title: r.title,
    servings: r.servings,
    timeMinutes: r.timeMinutes ?? null,
    tags: r.tags,
    ingredients: r.ingredients.map(({ swaps: _s, ...i }) => i),
    steps: r.steps,
    nutrition: r.nutrition ?? null,
    emoji: r.emoji,
    // Only photos stored online travel along; one kept on the phone would be too big.
    imageUrl: r.imageUrl && /^https?:/.test(r.imageUrl) ? r.imageUrl : null,
    sourceUrl: r.sourceUrl ?? null,
    keepsDays: r.keepsDays ?? null,
  };
}

/** A shared recipe as a draft you can save, or null if it doesn't look like one. */
export function draftFromShared(raw: unknown): (RecipeDraft & { from?: string }) | null {
  const d = raw as Record<string, unknown> | null;
  if (!d || typeof d.title !== 'string' || !Array.isArray(d.ingredients)) return null;
  return {
    title: d.title,
    servings: typeof d.servings === 'number' && d.servings > 0 ? d.servings : 2,
    timeMinutes: typeof d.timeMinutes === 'number' ? d.timeMinutes : null,
    tags: Array.isArray(d.tags) ? (d.tags as string[]) : [],
    ingredients: d.ingredients as RecipeDraft['ingredients'],
    steps: Array.isArray(d.steps) ? (d.steps as RecipeDraft['steps']) : [],
    nutrition: (d.nutrition as RecipeDraft['nutrition']) ?? null,
    emoji: typeof d.emoji === 'string' ? d.emoji : undefined,
    imageUrl: typeof d.imageUrl === 'string' ? d.imageUrl : null,
    sourceUrl: typeof d.sourceUrl === 'string' ? d.sourceUrl : null,
    from: typeof d.from === 'string' ? d.from : undefined,
  };
}
