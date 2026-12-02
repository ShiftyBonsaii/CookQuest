// Turn pasted text or a link into a structured recipe draft.

import { Platform } from 'react-native';
import type { AISettings, Ingredient, RecipeDraft, Step } from '../types';
import { AIError, getProvider, parseJsonReply } from './provider';

const SCHEMA = `{
  "title": string,
  "servings": number,                       // how many people the amounts are for; guess 2-4 if not stated
  "timeMinutes": number | null,             // total time
  "tags": string[],                         // 1-4 short tags from: Breakfast, Lunch, Dinner, Snack, Sweet, Baking, Quick, Vegetarian, Vegan, Spicy, Soup, Salad, Drink
  "emoji": string,                          // one food emoji that fits the dish
  "ingredients": [{
    "name": string,                         // lower case, no amount, e.g. "canned tomatoes"
    "amount": number | null,                // numeric, decimals not fractions; null for "to taste"
    "unit": string,                         // "g", "ml", "tbsp", "tsp", "cloves", "" for pieces...
    "note": string,                         // e.g. "finely chopped", "to taste", or ""
    "aisle": string                         // one of: Produce, Meat & fish, Dairy & eggs, Bakery, Pantry, Spices, Frozen, Drinks, Other
  }],
  "steps": [{
    "text": string,                         // one clear instruction, without the timer in brackets
    "minutes": number | null,               // if the step has a wait/cook time worth a timer
    "ingredients": number[]                 // indexes (0-based) of ingredients first added in this step
  }],
  "stepsGenerated": boolean,                // true if the source had no steps and you wrote them
  "nutrition": { "kcal": number, "protein": number, "carbs": number, "fat": number, "fibre": number }  // per serving, your best estimate in kcal and grams
}`;

function systemPrompt(ai: AISettings): string {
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

function toNumber(v: unknown): number | null {
  if (typeof v === 'number' && isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() && isFinite(Number(v))) return Number(v);
  return null;
}

export function cleanDraft(raw: RawRecipe): RecipeDraft {
  if (raw.error) throw new AIError("That doesn't look like a recipe. Try pasting the ingredients and steps.", 'bad-output');
  const ingredients: Ingredient[] = (raw.ingredients ?? [])
    .filter((i) => i && typeof i.name === 'string' && i.name.trim())
    .map((i) => ({
      name: String(i.name).trim(),
      amount: toNumber(i.amount),
      unit: typeof i.unit === 'string' ? i.unit.trim() : '',
      note: typeof i.note === 'string' ? i.note.trim() : '',
      aisle: typeof i.aisle === 'string' ? i.aisle : 'Other',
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
    throw new AIError("Couldn't find a recipe in that. Try pasting the ingredients and steps.", 'bad-output');
  }
  const n = raw.nutrition;
  return {
    title: (raw.title || 'Untitled recipe').trim(),
    servings: Math.max(1, Math.round(toNumber(raw.servings) ?? 2)),
    timeMinutes: toNumber(raw.timeMinutes),
    tags: Array.isArray(raw.tags) ? raw.tags.filter((t) => typeof t === 'string').slice(0, 4) : [],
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

export async function extractFromText(text: string, ai: AISettings): Promise<RecipeDraft> {
  const trimmed = text.trim();
  if (trimmed.length < 15) throw new AIError('Paste a bit more of the recipe first.', 'bad-output');
  const reply = await getProvider(ai).generate({
    system: systemPrompt(ai),
    prompt: `Here is the recipe text:\n\n${trimmed.slice(0, 40000)}`,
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

export async function extractFromLink(url: string, ai: AISettings): Promise<RecipeDraft> {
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
      system: systemPrompt(ai),
      prompt: `This recipe comes from ${url}.\n\n${page.text}`,
    });
    draft = cleanDraft(parseJsonReply<RawRecipe>(reply));
  } else {
    const reply = await getProvider(ai).generate({
      system: systemPrompt(ai),
      prompt: `Open this link and extract the recipe from it: ${url}\nReply with the JSON only.`,
      readUrl: url,
    });
    draft = cleanDraft(parseJsonReply<RawRecipe>(reply));
  }
  return { ...draft, sourceUrl: url, imageUrl: page?.imageUrl ?? null };
}
