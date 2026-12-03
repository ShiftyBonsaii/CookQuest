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
  /** Supermarket aisle, used by the shopping list. */
  aisle?: string;
  /** AI-suggested alternatives you can swap in. */
  swaps?: SwapOption[];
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

/** An AI-suggested alternative for one ingredient. */
export interface SwapOption {
  name: string;
  amount: number | null;
  unit: string;
  /** What changes if you use it, e.g. "Lighter, slightly coconutty". */
  effect: string;
}

/** Your personal take on a recipe, made by the AI from your note. */
export interface MyVersion {
  note: string;
  /** How many servings your version makes (unset: same as the original). */
  servings?: number;
  ingredients: Ingredient[];
  steps: Step[];
  /** Short list of what was changed and why. */
  changes: string[];
  nutrition?: Nutrition | null;
  createdAt: number;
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
  /** Ingredient index → chosen swap index. */
  activeSwaps?: Record<string, number>;
  myVersion?: MyVersion | null;
  /** Show "My version" by default when it exists. */
  useMyVersion?: boolean;
  /** Side dishes served with it (rice, salad, one of your recipes…). */
  sides?: Side[];
  /** AI estimates of nutrition per 1 unit of an ingredient, by unitKey (name|unit). */
  unitNutrition?: Record<string, Nutrition>;
  /** Days leftovers keep in the fridge. Unset: guessed from the dish. */
  keepsDays?: number | null;
  createdAt: number;
}

/** A side dish on a recipe. Amounts are for ONE serving and scale with it. */
export interface Side {
  id: string;
  name: string;
  /** Set when the side is another of your recipes. */
  recipeId?: string | null;
  /** For quick and AI sides: ingredients for one serving. */
  ingredients: Ingredient[];
  /** Per serving (quick and AI sides; recipe sides use that recipe's). */
  nutrition?: Nutrition | null;
  /** Short how-to, shown as an extra step in cooking mode. */
  how?: string;
  /** Your own portion: 1 = the normal amount, 1.5 = half as much again. */
  scale?: number;
}

/** One finished cooking session. Feeds XP now, Stats and leftovers later. */
export interface CookEntry extends SyncMeta {
  recipeId: string;
  recipeTitle: string;
  cookedAt: number;
  servingsMade: number;
  portionsEaten: number;
  kcalPerServing?: number | null;
  /** Full nutrition per serving at the time of cooking. */
  nutrition?: Nutrition | null;
  /** True if this was the first time this recipe was cooked. */
  firstTime: boolean;
  /** Leftover portions eaten later, from the Stash "Ate" buttons. */
  eats?: { at: number; portions: number; hidden?: boolean }[];
  /** The meal at cooking time is hidden from Stats (the food stays eaten). */
  hideMeal?: boolean;
  /** Extra side made with a meal (leftover rice…): not a cook of its own for the game. */
  side?: boolean;
  /** Days it keeps in the fridge (default 3). */
  keepsDays?: number;
  frozen?: boolean;
  /** When the leftovers went into / came out of the freezer. */
  frozenAt?: number | null;
  thawedAt?: number | null;
  /** Hidden from the Cooked row (finished or thrown away). */
  cleared?: boolean;
  /** Recipe image/emoji at the time, for the Cooked card. */
  emoji?: string;
  imageUrl?: string | null;
}

/** Something on the shopping list ("grab") or in the kitchen ("stash"). */
export interface StashItem extends SyncMeta {
  name: string;
  amount: number | null;
  unit: string;
  aisle: string;
  where: 'grab' | 'stash';
  /** Recipes this was added for (shopping list). */
  sources?: { recipeId: string; title: string }[];
  /** Extra on top of what the recipes need (shopping list −/+). */
  extra?: number;
  /** Running low, flagged by you (or guessed for spices). */
  low?: boolean;
  /** Spices: a rough guess of how many more cooks it lasts (never shown). */
  uses?: number;
  /** Use-by day (YYYY-MM-DD), set by you. */
  useBy?: string | null;
  productId?: string | null;
  addedAt: number;
  /** Set when it's on the family list or in the family Stash: the family's id. */
  family?: string | null;
  /** Who put it there (shown on family items). */
  addedBy?: string;
}

/** A specific product you buy, saved for one-tap adding. */
export interface Product extends SyncMeta {
  name: string;
  brand?: string;
  /** Package size. */
  amount: number | null;
  unit: string;
  barcode?: string | null;
  aisle: string;
  /** Per 100 g / 100 ml. */
  nutrition?: Nutrition | null;
  imageUrl?: string | null;
}

export type GoalType = 'muscle' | 'cut' | 'lose' | 'keep' | 'perf' | 'own';
export type Strictness = 'strict' | 'balanced' | 'relaxed';

export interface Body {
  sex: 'male' | 'female' | '';
  age: number | null;
  heightCm: number | null;
  weightKg: number | null;
}

/** How the AI understood a "My own goal" text. */
export interface OwnGoalReading {
  kcalDelta: number;
  proteinPerKg: number;
  summary: string;
  text: string;
}

export interface Goal {
  type: GoalType;
  ownText: string;
  ownReading?: OwnGoalReading | null;
  strict: Strictness;
  /** e.g. ['gym', 'running']. */
  training: string[];
  daysPerWeek: number;
}

/** Things the AI should know when suggesting swaps or writing My version. */
export interface AboutMe {
  diet: string;
  allergies: string;
  dislikes: string;
  kitchen: string;
}

export type StyleId = 'classic' | 'pixel' | 'diner';
export type Section = 'recipes' | 'stash' | 'stats' | 'me';

/** What you bought in the shop and what you're using. */
export interface ShopState {
  owned: string[];
  appStyle: StyleId;
  /** Per-section style; missing = same as the whole app. */
  sectionStyles: Partial<Record<Section, StyleId>>;
  /** Picture frame id, or null. */
  frame: string | null;
  /** Title shown under your name (item id), or null for your level title. */
  title: string | null;
  confetti: boolean;
  timerSound: 'beep' | 'bell';
  recapStyle: 'classic' | 'comic';
}

/** Game progress + preferences that follow you across devices. */
export interface Profile extends SyncMeta {
  name: string;
  xp: number;
  coins: number;
  /** Quest ids already rewarded, e.g. "2026-W49:new-recipe". */
  claimedQuests: string[];
  ai: AISettings;
  /** Small square JPEG as a data: URI. */
  photo?: string | null;
  body: Body;
  goal: Goal;
  about: AboutMe;
  shop: ShopState;
  /** In a family: where new shopping items go by default. */
  shopTo?: 'mine' | 'family';
}

export type OutPlace = 'restaurant' | 'fastfood' | 'cafe' | 'takeaway' | 'snack';

/** Something logged by hand on the Stats tab: food eaten out, or a workout. */
export interface LogEntry extends SyncMeta {
  at: number;
  type: 'out' | 'workout';
  // eating out
  place?: OutPlace;
  what?: string;
  nutrition?: Nutrition | null;
  roast?: string;
  /** The roast in both languages, so it follows the app language. */
  roasts?: { en?: string; cs?: string };
  // workout
  sport?: string;
  minutes?: number;
  effort?: 'easy' | 'medium' | 'hard';
  kcalBurned?: number;
  /** 'health' when it came from Health Connect. */
  source?: 'manual' | 'health';
  title?: string;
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
  /** Import workouts from Android Health Connect on this device. */
  healthConnect?: boolean;
  /** Small vibrations when tapping buttons (default on). */
  haptics?: boolean;
  /** Phone reminders on this device (all off by default). */
  reminders?: { leftovers?: boolean; shopping?: boolean; streak?: boolean };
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
  /** Read from a video: amounts may be the AI's guesses. */
  fromVideo?: boolean;
}

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';

/** One planned meal in the meal planner. */
export interface PlanEntry extends SyncMeta {
  /** Local date, "2026-12-07". */
  day: string;
  meal: MealSlot;
  recipeId?: string | null;
  /** Shown when there's no recipe: leftovers or something typed by hand. */
  title?: string;
  /** Leftovers from this cooking-log entry. */
  cookId?: string | null;
  servings: number;
}
