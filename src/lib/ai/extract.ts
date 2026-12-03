// Turn pasted text or a link into a structured recipe draft.

import { Platform } from 'react-native';
import type { AISettings, Ingredient, MyVersion, Recipe, RecipeDraft, Step, SwapOption } from '../types';
import { AIError, getProvider, parseJsonReply } from './provider';

const SCHEMA = `{
  "title": string,
  "servings": number,                       // how many people the amounts are for; guess 2-4 if not stated
  "timeMinutes": number | null,             // total time
  "tags": string[],                         // 4-8 short tags, in the recipe's language, capitalised, in this order:
                                            //  1) meal type: Breakfast, Lunch, Dinner, Snack, Dessert, Drink (1-2)
                                            //  2) the 1-3 main ingredients or dish type, e.g. "Ground beef", "Pasta", "Chicken", "Rice", "Soup", "Salad"
                                            //  3) diet and style where true: Quick (under 30 min), Vegetarian, Vegan, High protein, Spicy, Baking, One pot
                                            //  4) allergens it CONTAINS, written "Contains lactose", "Contains gluten", "Contains eggs", "Contains nuts", "Contains peanuts", "Contains fish", "Contains shellfish", "Contains soy", "Contains sesame", "Contains celery", "Contains mustard"
                                            //     (or the same in the recipe's language, e.g. Czech "Obsahuje laktózu", "Obsahuje lepek"); add "Lactose free" / "Gluten free" only when it really has none
  "emoji": string,                          // one food emoji that fits the dish
  "ingredients": [{
    "name": string,                         // lower case, no amount, e.g. "canned tomatoes"
    "amount": number | null,                // numeric, decimals not fractions; null for "to taste"
    "unit": string,                         // "g", "ml", "tbsp", "tsp", "clove", "pinch", "can", "bunch", "pcs" for whole items (1 onion → 1 pcs); in Czech recipes "g", "ml", "lžíce", "lžička", "stroužek", "špetka", "plechovka", "svazek", "ks"; "" only for "to taste"
    "note": string,                         // e.g. "finely chopped", "to taste", or ""
    "aisle": string,                        // one of: Produce, Meat & fish, Dairy & eggs, Bakery, Pantry, Spices, Frozen, Drinks, Other
    "swaps": [{                             // 2-3 alternatives for main ingredients (protein, dairy, carbs, fats, sweeteners); [] for salt, water, spices and the like
      "name": string, "amount": number | null, "unit": string,
      "effect": string                      // under 8 words: how the dish changes, e.g. "lighter, a bit tangier"
    }]
  }],
  "steps": [{
    "text": string,                         // one clear instruction, without the timer in brackets
    "minutes": number | null,               // if the step has a wait/cook time worth a timer
    "ingredients": number[]                 // indexes (0-based) of ingredients first added in this step
  }],
  "stepsGenerated": boolean,                // true if the source had no steps and you wrote them
  "nutrition": { "kcal": number, "protein": number, "carbs": number, "fat": number, "fibre": number }  // per serving, your best estimate in kcal and grams
}`;

function systemPrompt(ai: AISettings, context = ''): string {
  const lang = ai.recipeLanguage.trim()
    ? `Write the recipe in ${ai.recipeLanguage.trim()}.`
    : 'Keep the recipe in the same language as the source.';
  const units = ai.units === 'metric'
    ? 'Convert cups, ounces and pounds to metric (g / ml). Keep tbsp and tsp.'
    : 'Keep units as written.';
  return [
    'You turn messy recipe text (blog posts, social media captions, notes) into a clean, structured recipe.',
    'Ignore life stories, ads, comments and navigation text.',
    'If the text has ingredients but no method, write short, practical steps yourself and set stepsGenerated to true.',
    'If the text has steps, keep their meaning but make each one a single clear action.',
    lang,
    units,
    'If the text is not a recipe at all, reply {"error": "not a recipe"}.',
    context ? `${context}\nKeep the recipe itself as written; use this only to pick fitting swaps.` : '',
    'Reply with JSON only, matching this shape:',
    SCHEMA,
  ].join('\n');
}

interface RawRecipe {
  error?: string;
  title?: string;
  servings?: number;
  timeMinutes?: number | null;
  tags?: string[];
  emoji?: string;
  ingredients?: Partial<Ingredient>[];
  steps?: Partial<Step>[];
  stepsGenerated?: boolean;
  nutrition?: RecipeDraft['nutrition'];
}

function cleanSwaps(v: unknown): SwapOption[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const out = v
    .filter((s) => s && typeof s.name === 'string' && s.name.trim())
    .slice(0, 3)
    .map((s) => ({
      name: String(s.name).trim(),
      amount: toNumber(s.amount),
      unit: typeof s.unit === 'string' ? s.unit.trim() : '',
      effect: typeof s.effect === 'string' ? s.effect.trim() : '',
    }));
  return out.length ? out : undefined;
}

export function toNumber(v: unknown): number | null {
  if (typeof v === 'number' && isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() && isFinite(Number(v))) return Number(v);
  return null;
}

export function cleanDraft(raw: RawRecipe): RecipeDraft {
  if (raw.error) throw new AIError('aierr.notRecipe', 'bad-output');
  const ingredients: Ingredient[] = (raw.ingredients ?? [])
    .filter((i) => i && typeof i.name === 'string' && i.name.trim())
    .map((i) => ({
      name: String(i.name).trim(),
      amount: toNumber(i.amount),
      unit: typeof i.unit === 'string' ? i.unit.trim() : '',
      note: typeof i.note === 'string' ? i.note.trim() : '',
      aisle: typeof i.aisle === 'string' ? i.aisle : 'Other',
      swaps: cleanSwaps(i.swaps),
    }));
  const steps: Step[] = (raw.steps ?? [])
    .filter((s) => s && typeof s.text === 'string' && s.text.trim())
    .map((s) => ({
      text: String(s.text).trim(),
      minutes: toNumber(s.minutes),
      ingredients: Array.isArray(s.ingredients)
        ? s.ingredients.filter((n) => typeof n === 'number' && n >= 0 && n < ingredients.length)
        : [],
    }));
  if (!ingredients.length && !steps.length) {
    throw new AIError('aierr.notRecipe', 'bad-output');
  }
  const n = raw.nutrition;
  return {
    title: (raw.title || 'Untitled recipe').trim(),
    servings: Math.max(1, Math.round(toNumber(raw.servings) ?? 2)),
    timeMinutes: toNumber(raw.timeMinutes),
    tags: Array.isArray(raw.tags) ? raw.tags.filter((t) => typeof t === 'string').map((t) => t.trim()).filter(Boolean).slice(0, 8) : [],
    emoji: typeof raw.emoji === 'string' ? raw.emoji : '🍽️',
    ingredients,
    steps,
    stepsGenerated: !!raw.stepsGenerated,
    nutrition:
      n && toNumber(n.kcal) != null
        ? {
            kcal: Math.round(toNumber(n.kcal)!),
            protein: Math.round(toNumber(n.protein) ?? 0),
            carbs: Math.round(toNumber(n.carbs) ?? 0),
            fat: Math.round(toNumber(n.fat) ?? 0),
            fibre: Math.round(toNumber(n.fibre) ?? 0),
          }
        : null,
  };
}

export async function extractFromText(text: string, ai: AISettings, context = ''): Promise<RecipeDraft> {
  const trimmed = text.trim();
  if (trimmed.length < 15) throw new AIError('aierr.tooShort', 'bad-output');
  const reply = await getProvider(ai).generate({
    system: systemPrompt(ai, context),
    prompt: `Here is the recipe text:\n\n${trimmed.slice(0, 40000)}`,
  });
  return cleanDraft(parseJsonReply<RawRecipe>(reply));
}

/** Read a recipe from photos (a cookbook page, a handwritten card, a screenshot). */
export async function extractFromImages(images: { mime: string; base64: string }[], ai: AISettings, context = ''): Promise<RecipeDraft> {
  if (!images.length) throw new AIError('aierr.tooShort', 'bad-output');
  const reply = await getProvider(ai).generate({
    system: systemPrompt(ai, context),
    prompt:
      images.length > 1
        ? `These ${images.length} photos show one recipe, in order (it may continue across pages). Read all the text, including handwriting, and extract the recipe.`
        : 'This photo shows a recipe (a cookbook page, a handwritten card or a screenshot). Read all the text, including handwriting, and extract the recipe.',
    images,
  });
  return cleanDraft(parseJsonReply<RawRecipe>(reply));
}

// ---------- Links ----------

interface PageInfo {
  text: string;
  imageUrl: string | null;
  title: string | null;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function metaContent(html: string, prop: string): string | null {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*>`, 'i');
  const tag = html.match(re)?.[0];
  const content = tag?.match(/content=["']([^"']*)["']/i)?.[1];
  return content ? decodeEntities(content) : null;
}

/** Most recipe sites embed a schema.org "Recipe" in JSON-LD. Use it when present. */
function findJsonLdRecipe(html: string): Record<string, unknown> | null {
  const blocks = html.match(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi) ?? [];
  for (const block of blocks) {
    const json = block.replace(/^<script[^>]*>/i, '').replace(/<\/script>$/i, '');
    try {
      const data = JSON.parse(json);
      const queue: unknown[] = [data];
      while (queue.length) {
        const item = queue.shift();
        if (Array.isArray(item)) queue.push(...item);
        else if (item && typeof item === 'object') {
          const obj = item as Record<string, unknown>;
          const type = obj['@type'];
          if (type === 'Recipe' || (Array.isArray(type) && type.includes('Recipe'))) return obj;
          if (obj['@graph']) queue.push(obj['@graph']);
        }
      }
    } catch {
      // ignore broken JSON-LD
    }
  }
  return null;
}

function ldImage(img: unknown): string | null {
  if (!img) return null;
  if (typeof img === 'string') return img;
  if (Array.isArray(img)) return ldImage(img[0]);
  if (typeof img === 'object' && 'url' in (img as object)) return String((img as { url: unknown }).url);
  return null;
}

function pageToText(html: string): PageInfo {
  const ld = findJsonLdRecipe(html);
  const ogImage = metaContent(html, 'og:image');
  const ogTitle = metaContent(html, 'og:title');
  const ogDesc = metaContent(html, 'og:description') ?? metaContent(html, 'description');
  if (ld) {
    return {
      text: `Structured recipe data from the page:\n${JSON.stringify(ld).slice(0, 30000)}`,
      imageUrl: ldImage(ld.image) ?? ogImage,
      title: typeof ld.name === 'string' ? ld.name : ogTitle,
    };
  }
  const body = decodeEntities(
    html
      .replace(/<(script|style|noscript|svg|nav|footer|header)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<br\s*\/?>|<\/(p|li|h\d|div)>/gi, '\n')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
  const text = [ogTitle, ogDesc, body].filter(Boolean).join('\n\n');
  return { text: text.slice(0, 40000), imageUrl: ogImage, title: ogTitle };
}

export function findUrl(text: string): string | null {
  return text.match(/https?:\/\/[^\s"'<>]+/i)?.[0] ?? null;
}

export async function extractFromLink(url: string, ai: AISettings, context = ''): Promise<RecipeDraft> {
  let page: PageInfo | null = null;
  try {
    // Works in the Android app. In a desktop browser most sites block this
    // (CORS), so we fall back to letting the AI open the link itself.
    const res = await fetch(url, {
      headers: Platform.OS === 'web' ? {} : { 'User-Agent': 'Mozilla/5.0 (Linux; Android 14) RecipeApp', Accept: 'text/html' },
    });
    if (res.ok) page = pageToText(await res.text());
  } catch {
    page = null;
  }

  let draft: RecipeDraft;
  if (page && page.text.length > 200) {
    const reply = await getProvider(ai).generate({
      system: systemPrompt(ai, context),
      prompt: `This recipe comes from ${url}.\n\n${page.text}`,
    });
    draft = cleanDraft(parseJsonReply<RawRecipe>(reply));
  } else {
    const reply = await getProvider(ai).generate({
      system: systemPrompt(ai, context),
      prompt: `Open this link and extract the recipe from it: ${url}\nReply with the JSON only.`,
      readUrl: url,
    });
    draft = cleanDraft(parseJsonReply<RawRecipe>(reply));
  }
  return { ...draft, sourceUrl: url, imageUrl: page?.imageUrl ?? null };
}

// ---------- YouTube videos ----------

/** The video id of a YouTube link (watch, youtu.be, shorts), or null. */
export function youTubeId(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/i);
  return m ? m[1] : null;
}

/** Gemini watches the video (sound and on-screen text) and writes the recipe. */
export async function extractFromVideo(url: string, ai: AISettings, context = ''): Promise<RecipeDraft> {
  const id = youTubeId(url);
  if (!id) throw new AIError('add.notLink', 'bad-output');
  const reply = await getProvider(ai).generate({
    system: systemPrompt(ai, context),
    prompt: [
      'This is a cooking video. Watch it and listen to it, read any text on screen and use the description if you can, then extract the recipe.',
      'When an amount is not said or shown, estimate a sensible one from what you see.',
      'Reply with the JSON only.',
    ].join('\n'),
    video: `https://www.youtube.com/watch?v=${id}`,
  });
  const draft = cleanDraft(parseJsonReply<RawRecipe>(reply));
  return { ...draft, sourceUrl: url, imageUrl: `https://img.youtube.com/vi/${id}/hqdefault.jpg`, fromVideo: true };
}

// ---------- Swaps for a saved recipe ----------

export function langLine(ai: AISettings, sample: string): string {
  return ai.recipeLanguage.trim()
    ? `Write in ${ai.recipeLanguage.trim()}.`
    : `Write in the same language as the recipe (it starts: "${sample.slice(0, 80)}").`;
}

/** Ask for 2-3 alternatives per main ingredient. Returns swaps per ingredient index. */
export async function suggestSwaps(recipe: Recipe, ai: AISettings, context = ''): Promise<(SwapOption[] | undefined)[]> {
  const list = recipe.ingredients.map((i, n) => `${n}. ${[i.amount ?? '', i.unit, i.name].join(' ').trim()}`).join('\n');
  const reply = await getProvider(ai).generate({
    system: [
      'You suggest ingredient swaps for a home cook.',
      'For each main ingredient (protein, dairy, carbs, fats, sweeteners, main vegetables) give 2-3 realistic alternatives with amounts for the same servings.',
      'Skip salt, water, spices and other small things (give []).',
      'Each "effect" is under 8 words and says how the dish changes, e.g. "lighter, a bit tangier".',
      langLine(ai, recipe.title),
      context,
      'Reply with JSON only: {"swaps": [{"index": number, "options": [{"name": string, "amount": number | null, "unit": string, "effect": string}]}]}',
    ].join('\n'),
    prompt: `Recipe: ${recipe.title} (${recipe.servings} servings)\nIngredients:\n${list}`,
  });
  const raw = parseJsonReply<{ swaps?: { index?: unknown; options?: unknown }[] }>(reply);
  const out: (SwapOption[] | undefined)[] = recipe.ingredients.map(() => undefined);
  for (const s of raw.swaps ?? []) {
    const idx = toNumber(s?.index);
    if (idx == null || idx < 0 || idx >= out.length) continue;
    out[idx] = cleanSwaps(s.options);
  }
  if (!out.some(Boolean)) throw new AIError('aierr.noSwaps', 'bad-output');
  return out;
}

// ---------- My version ----------

/** Rewrite a recipe following the cook's note, e.g. "less spicy, no mushrooms, for 1". */
export async function makeMyVersion(recipe: Recipe, note: string, ai: AISettings, context = ''): Promise<MyVersion> {
  const reply = await getProvider(ai).generate({
    system: [
      'You adjust a recipe to a home cook\'s wishes. Keep everything they did not ask to change.',
      'Keep the same number of servings unless they ask otherwise. Amounts are for the whole recipe ("servings" portions).',
      'If they want smaller or bigger portions but say the amounts are fine (or don\'t ask to change them), keep every amount the same and only change "servings": smaller portions means more servings from the same food. If they want to cook for a different number of people, scale the amounts and set "servings".',
      'List each change in "changes" as a short sentence (under 12 words).',
      'Also re-estimate nutrition per serving.',
      langLine(ai, recipe.title),
      context,
      ai.units === 'metric' ? 'Use metric units (g / ml), tbsp and tsp.' : '',
      'Reply with JSON only, shaped like:',
      '{"servings": number, "ingredients": [{"name": string, "amount": number | null, "unit": string, "note": string, "aisle": string}], "steps": [{"text": string, "minutes": number | null, "ingredients": number[]}], "changes": string[], "nutrition": {"kcal": number, "protein": number, "carbs": number, "fat": number, "fibre": number}}',
    ].join('\n'),
    prompt: `My wish: ${note.trim()}\n\nRecipe (${recipe.servings} servings):\n${JSON.stringify({
      title: recipe.title,
      ingredients: recipe.ingredients.map(({ swaps: _s, ...i }) => i),
      steps: recipe.steps,
    })}`,
  });
  const raw = parseJsonReply<RawRecipe & { changes?: unknown }>(reply);
  const d = cleanDraft({ ...raw, title: recipe.title, servings: recipe.servings });
  const sv = toNumber((raw as { servings?: unknown }).servings);
  const servings = sv && sv > 0 && sv <= 50 ? Math.round(sv * 2) / 2 : undefined;
  // Keep swaps for ingredients that are still there.
  const ingredients = d.ingredients.map((i) => {
    const old = recipe.ingredients.find((o) => o.name.toLowerCase() === i.name.toLowerCase());
    return old?.swaps ? { ...i, swaps: old.swaps } : i;
  });
  const changes = Array.isArray(raw.changes) ? raw.changes.filter((c): c is string => typeof c === 'string').slice(0, 10) : [];
  return {
    note: note.trim(),
    ...(servings && servings !== recipe.servings ? { servings } : {}),
    ingredients,
    steps: d.steps,
    changes,
    nutrition: d.nutrition,
    createdAt: Date.now(),
  };
}
