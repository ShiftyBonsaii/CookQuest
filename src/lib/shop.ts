// Coins shop, badges and unlocks. Badges are worked out from your data, so
// nothing extra needs saving; bought items are stored in profile.shop.

import { addDays, dayStart } from './goals';
import { levelFromXp, titleForLevel } from './game';
import type { IconName } from '../components/ui';
import type { TKey } from './i18n';
import type { CookEntry, LogEntry, Profile, Recipe } from './types';

export type ItemKind = 'style' | 'frame' | 'title' | 'confetti' | 'sound' | 'recap';

export interface ShopItem {
  id: string;
  kind: ItemKind;
  /** Price in coins. Items without a price are earned with a badge or level. */
  price?: number;
  /** Badge or level that unlocks it for free. */
  earnedBy?: BadgeId;
  icon: IconName;
}

export const ITEMS: ShopItem[] = [
  { id: 'style.pixel', kind: 'style', price: 800, icon: 'grid-outline' },
  { id: 'style.diner', kind: 'style', price: 600, icon: 'cafe-outline' },
  { id: 'frame.chef', kind: 'frame', price: 200, icon: 'restaurant-outline' },
  { id: 'confetti', kind: 'confetti', price: 150, icon: 'sparkles-outline' },
  { id: 'sound.bell', kind: 'sound', price: 100, icon: 'notifications-outline' },
  { id: 'recap.comic', kind: 'recap', price: 250, icon: 'flash-outline' },
  { id: 'title.dragon', kind: 'title', price: 300, icon: 'shield-outline' },
  // Earned, not bought
  { id: 'frame.gold', kind: 'frame', earnedBy: 'level-5', icon: 'star-outline' },
  { id: 'frame.leaf', kind: 'frame', earnedBy: 'zero-waste', icon: 'leaf-outline' },
  { id: 'title.loyal', kind: 'title', earnedBy: 'master', icon: 'heart-outline' },
  { id: 'title.fire', kind: 'title', earnedBy: 'streak-5', icon: 'flame-outline' },
  { id: 'title.homebody', kind: 'title', earnedBy: 'no-fastfood', icon: 'home-outline' },
];

export const FRAME_COLOURS: Record<string, string> = {
  'frame.chef': '#ffffff',
  'frame.gold': '#e8b923',
  'frame.leaf': '#3aa55d',
};

export type BadgeId = 'first-cook' | 'streak-5' | 'zero-waste' | 'recipes-10' | 'master' | 'no-fastfood' | 'level-5';
export const BADGES: { id: BadgeId; icon: IconName; colour: string }[] = [
  { id: 'first-cook', icon: 'restaurant-outline', colour: '#e0522f' },
  { id: 'streak-5', icon: 'flame', colour: '#f08a00' },
  { id: 'zero-waste', icon: 'leaf-outline', colour: '#2fb14a' },
  { id: 'recipes-10', icon: 'library-outline', colour: '#7a4ee0' },
  { id: 'master', icon: 'trophy-outline', colour: '#d99613' },
  { id: 'no-fastfood', icon: 'nutrition-outline', colour: '#1f6fb2' },
  { id: 'level-5', icon: 'star-outline', colour: '#c2410c' },
];

/** Longest run of cooking days, allowing one rest day in between. */
function longestStreak(cooks: CookEntry[]): number {
  const days = [...new Set(cooks.map((c) => dayStart(c.cookedAt)))].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  let prev = -Infinity;
  for (const d of days) {
    run = d - prev <= 2 * 86400000 + 3600000 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

export function earnedBadges(p: Profile, recipes: Recipe[], allCooks: CookEntry[], logs: LogEntry[], now = Date.now()): Set<BadgeId> {
  const out = new Set<BadgeId>();
  const cooks = allCooks.filter((c) => !c.side);
  if (cooks.length) out.add('first-cook');
  if (longestStreak(cooks) >= 5) out.add('streak-5');
  const leftoverPortions = cooks.reduce((s, c) => s + (c.eats ?? []).reduce((a, e) => a + e.portions, 0), 0);
  if (leftoverPortions >= 5) out.add('zero-waste');
  if (recipes.length >= 10) out.add('recipes-10');
  const counts = new Map<string, number>();
  cooks.forEach((c) => counts.set(c.recipeId, (counts.get(c.recipeId) ?? 0) + 1));
  if ([...counts.values()].some((n) => n >= 5)) out.add('master');
  if (levelFromXp(p.xp).level >= 5) out.add('level-5');
  // A finished week (Mon-Sun) with 3+ home cooks and no fast food.
  const monday = (ts: number) => {
    const d = dayStart(ts);
    return addDays(d, -((new Date(d).getDay() + 6) % 7));
  };
  const thisWeek = monday(now);
  const weeks = new Set(cooks.map((c) => monday(c.cookedAt)).filter((w) => w < thisWeek));
  for (const w of weeks) {
    const end = addDays(w, 7);
    const home = cooks.filter((c) => c.cookedAt >= w && c.cookedAt < end).length;
    const fast = logs.some((l) => l.type === 'out' && l.place === 'fastfood' && l.at >= w && l.at < end);
    if (home >= 3 && !fast) {
      out.add('no-fastfood');
      break;
    }
  }
  return out;
}

export function owns(p: Profile, item: ShopItem, badges: Set<BadgeId>): boolean {
  return p.shop.owned.includes(item.id) || (!!item.earnedBy && badges.has(item.earnedBy));
}

/** Title under your name: a chosen title item, or the one for your level. */
export function displayTitle(p: Profile, badges: Set<BadgeId>): TKey {
  const item = ITEMS.find((i) => i.id === p.shop.title);
  if (item && owns(p, item, badges)) return `item.${item.id}` as TKey;
  return titleForLevel(levelFromXp(p.xp).level);
}

/** Shop items handed out on the level roadmap. */
const LEVEL_ITEMS: Record<number, string> = {
  3: 'sound.bell',
  5: 'frame.gold',
  8: 'confetti',
  10: 'frame.chef',
  12: 'recap.comic',
  15: 'style.diner',
  20: 'title.dragon',
  25: 'style.pixel',
};

export const MAX_LEVEL = 100;

export interface LevelReward {
  level: number;
  coins: number;
  /** Every 5th level is a milestone with a coin bonus; every 10th a big one. */
  milestone: 'none' | 'small' | 'big';
  item?: ShopItem;
}

/** What reaching `level` gives you. Bigger levels give more coins. */
export function levelReward(level: number): LevelReward {
  const id = LEVEL_ITEMS[level];
  const milestone = level % 10 === 0 ? 'big' : level % 5 === 0 ? 'small' : 'none';
  const base = 20 + 10 * level;
  const coins = milestone === 'big' ? base * 3 : milestone === 'small' ? base * 2 : base;
  return { level, coins, milestone, item: id ? ITEMS.find((i) => i.id === id) : undefined };
}

export const levelClaimId = (level: number) => `level:${level}`;

/** Levels you've reached but haven't claimed yet. */
export function unclaimedLevels(p: Profile): number[] {
  const out: number[] = [];
  for (let l = 2; l <= levelFromXp(p.xp).level; l++) if (!p.claimedQuests.includes(levelClaimId(l))) out.push(l);
  return out;
}

/** The profile changes for claiming a level. Items you already own turn into half their price in coins. */
export function claimLevel(p: Profile, level: number, badges: Set<BadgeId>): { patch: Pick<Profile, 'coins' | 'shop' | 'claimedQuests'>; refund: number } | null {
  if (level > levelFromXp(p.xp).level || p.claimedQuests.includes(levelClaimId(level))) return null;
  const r = levelReward(level);
  let coins = p.coins + r.coins;
  let owned = p.shop.owned;
  let refund = 0;
  if (r.item) {
    if (!owns(p, r.item, badges)) owned = [...owned, r.item.id];
    else if (r.item.price) refund = Math.round(r.item.price / 2);
  }
  coins += refund;
  return { patch: { coins, shop: { ...p.shop, owned }, claimedQuests: [...p.claimedQuests, levelClaimId(level)] }, refund };
}
