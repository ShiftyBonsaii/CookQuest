// Small AI helpers for Stats and goals: calorie estimates for food eaten
// out (with a playful one-liner) and reading a goal written in your own words.

import type { AISettings, Body, Nutrition, OutPlace, OwnGoalReading } from '../types';
import { AIError } from './errors';
import { getProvider, parseJsonReply } from './provider';

function num(v: unknown, fallback = 0): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  return isFinite(n) ? n : fallback;
}

const PLACE: Record<OutPlace, string> = {
  restaurant: 'a restaurant',
  fastfood: 'a fast food place',
  cafe: 'a café',
  takeaway: 'takeaway / delivery',
  snack: 'a snack',
};

/** Estimate nutrition of a meal eaten out, plus a short friendly roast. */
export async function estimateMeal(
  what: string,
  place: OutPlace,
  ai: AISettings,
  language: string,
): Promise<{ nutrition: Nutrition; roast: string; roasts: { en: string; cs: string } }> {
  if (what.trim().length < 2) throw new AIError('aierr.tooShort', 'bad-output');
  const reply = await getProvider(ai).generate({
    system: [
      'You estimate the nutrition of food someone ate, using typical portion sizes.',
      'Also write a short, playful, kind roast about it (under 14 words, no emojis, never about body or weight).',
      'Write the roast twice, the same joke in English and in natural Czech.',
      'Reply with JSON only: {"kcal": number, "protein": number, "carbs": number, "fat": number, "fibre": number, "roast_en": string, "roast_cs": string}',
    ].join('\n'),
    prompt: `From ${PLACE[place]}: ${what.trim().slice(0, 500)}`,
  });
  const r = parseJsonReply<Record<string, unknown>>(reply);
  const kcal = Math.round(num(r.kcal));
  const line = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 140) : '');
  const en = line(r.roast_en) || line(r.roast);
  const cs = line(r.roast_cs);
  if (!kcal) throw new AIError('aierr.garbled', 'bad-output');
  return {
    nutrition: {
      kcal,
      protein: Math.round(num(r.protein)),
      carbs: Math.round(num(r.carbs)),
      fat: Math.round(num(r.fat)),
      fibre: Math.round(num(r.fibre)),
    },
    roast: language === 'Czech' ? cs || en : en || cs,
    roasts: { en: en || cs, cs: cs || en },
  };
}

/** Turn "build muscle but eat what I like" into numbers and a plain summary. */
export async function readOwnGoal(text: string, body: Body, ai: AISettings, language: string): Promise<OwnGoalReading> {
  if (text.trim().length < 5) throw new AIError('aierr.tooShort', 'bad-output');
  const reply = await getProvider(ai).generate({
    system: [
      "You turn someone's fitness or food goal, written in their own words, into daily nutrition settings.",
      'kcalDelta is calories per day above (+) or below (-) maintenance, between -750 and +600.',
      'proteinPerKg is grams of protein per kg of body weight per day, between 0.8 and 2.4.',
      `summary: 1-2 short sentences in ${language}, speaking to them ("you"), saying what the app will do (calories, protein, and how recipes will be adjusted).`,
      'Reply with JSON only: {"kcalDelta": number, "proteinPerKg": number, "summary": string}',
    ].join('\n'),
    prompt: `Goal: ${text.trim().slice(0, 800)}\nBody: ${JSON.stringify(body)}`,
  });
  const r = parseJsonReply<Record<string, unknown>>(reply);
  return {
    kcalDelta: Math.max(-750, Math.min(600, Math.round(num(r.kcalDelta)))),
    proteinPerKg: Math.max(0.8, Math.min(2.4, Math.round(num(r.proteinPerKg, 1.6) * 10) / 10)),
    summary: typeof r.summary === 'string' ? r.summary.trim() : '',
    text: text.trim(),
  };
}
