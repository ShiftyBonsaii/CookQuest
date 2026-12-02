// Shared data types. Everything that syncs is a "SyncItem": it has an id,
// an updatedAt timestamp (ms) and an optional deleted flag, so the sync
// layer can merge copies from different devices (newest wins).

export interface SyncMeta {
  id: string;
  updatedAt: number;
  deleted?: boolean;
}

export interface Ingredient {
  name: string;
  /** Numeric amount for the recipe's base servings, or null for "to taste" etc. */
  amount: number | null;
  unit: string;
  /** Free text like "finely chopped" or "to taste". */
  note?: string;
  /** Supermarket aisle, used by the shopping list later (stage 2). */
  aisle?: string;
}

export interface Step {
  text: string;
  /** Minutes for a timer on this step, if the step has a wait in it. */
  minutes?: number | null;
  /** Indexes into the recipe's ingredients list that are added in this step. */
  ingredients?: number[];
}

export interface Nutrition {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre?: number;
}

export interface Recipe extends SyncMeta {
  title: string;
  servings: number;
  timeMinutes?: number | null;
  tags: string[];
  ingredients: Ingredient[];
  steps: Step[];
  /** AI estimate, per serving. */
  nutrition?: Nutrition | null;
  emoji?: string;
  imageUrl?: string | null;
  sourceUrl?: string | null;
  /** True when the AI wrote the steps because the source had none. */
  stepsGenerated?: boolean;
  createdAt: number;
}

/** One finished cooking session. Feeds XP now, Stats and leftovers later. */
export interface CookEntry extends SyncMeta {
  recipeId: string;
  recipeTitle: string;
  cookedAt: number;
  servingsMade: number;
  portionsEaten: number;
  kcalPerServing?: number | null;
  /** True if this was the first time this recipe was cooked. */
  firstTime: boolean;
}

/** Game progress + preferences that follow you across devices. */
export interface Profile extends SyncMeta {
  name: string;
  xp: number;
  coins: number;
  /** Quest ids already rewarded, e.g. "2026-W49:new-recipe". */
  claimedQuests: string[];
  ai: AISettings;
}

export type AIProviderName = 'gemini' | 'claude';

export interface AISettings {
  provider: AIProviderName;
  geminiKey: string;
  /** Empty = pick automatically. */
  geminiModel: string;
  claudeKey: string;
  claudeModel: string;
  /** Empty = keep the recipe's own language. */
  recipeLanguage: string;
  units: 'metric' | 'as-written';
}

export type ThemeMode = 'system' | 'light' | 'dark';

/** Device-only preferences (not synced). */
export interface LocalPrefs {
  theme: ThemeMode;
  accent: string;
  /** 'system' follows the phone's language. */
  language: 'system' | 'en' | 'cs';
  /** Set once the welcome introduction has been seen. */
  seenIntro: boolean;
  supabaseUrl: string;
  supabaseKey: string;
}

export interface RecipeDraft {
  title: string;
  servings: number;
  timeMinutes?: number | null;
  tags: string[];
  ingredients: Ingredient[];
  steps: Step[];
  nutrition?: Nutrition | null;
  emoji?: string;
  imageUrl?: string | null;
  sourceUrl?: string | null;
  stepsGenerated?: boolean;
}
