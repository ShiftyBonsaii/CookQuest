// App state: recipes, cooking log, profile (XP, coins, AI settings) and
// device preferences. Everything is saved on the device right away, and
// synced to Supabase in the background when you're signed in.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import { BUILT_IN_SUPABASE, SUPABASE_KEY, SUPABASE_URL } from './config';
import { REWARDS, allQuests, levelFromXp } from './game';
import { resolveLang, translate } from './i18n';
import { movePhotosToCloud } from './photoSync';
import { sharedCopy } from './share';
import { createFamily, fetchFamily, FamilySetupError, getSharedRecipe, getSupabase, shareRecipeOnline, joinFamily, leaveFamily, renameInFamily, syncKind, type FamilyInfo, type Kind } from './sync';
import { keepsDaysFor, planGrab, planUse } from './stash';
import type { CookEntry, Ingredient, LocalPrefs, LogEntry, PlanEntry, Product, Profile, Recipe, RecipeDraft, StashItem, SyncMeta } from './types';

const KEYS = {
  recipes: 'cq.recipes.v1',
  cooks: 'cq.cooks.v1',
  profile: 'cq.profile.v1',
  prefs: 'cq.prefs.v1',
  sync: 'cq.sync.v1',
  stash: 'cq.stash.v1',
  products: 'cq.products.v1',
  logs: 'cq.logs.v1',
  plans: 'cq.plans.v1',
  family: 'cq.family.v1',
};

const ENV_SUPABASE_URL = SUPABASE_URL;
const ENV_SUPABASE_KEY = SUPABASE_KEY;

export const DEFAULT_PROFILE: Profile = {
  id: 'me',
  updatedAt: 0,
  name: '',
  xp: 0,
  coins: 0,
  claimedQuests: [],
  ai: {
    provider: 'gemini',
    geminiKey: '',
    geminiModel: '',
    claudeKey: '',
    claudeModel: 'claude-opus-5-5',
    recipeLanguage: '',
    units: 'metric',
  },
  photo: null,
  body: { sex: '', age: null, heightCm: null, weightKg: null },
  goal: { type: 'keep', ownText: '', ownReading: null, strict: 'balanced', training: [], daysPerWeek: 3 },
  about: { diet: '', allergies: '', dislikes: '', kitchen: '' },
  shop: { owned: [], appStyle: 'classic', sectionStyles: {}, frame: null, title: null, confetti: false, timerSound: 'beep', recapStyle: 'classic' },
};

/** Fill in fields that older saves (or other devices on older versions) don't have. */
function withDefaults(p: Partial<Profile>): Profile {
  const d = DEFAULT_PROFILE;
  return {
    ...d,
    ...p,
    ai: { ...d.ai, ...p.ai },
    body: { ...d.body, ...p.body },
    goal: { ...d.goal, ...p.goal },
    about: { ...d.about, ...p.about },
    shop: { ...d.shop, ...p.shop },
  } as Profile;
}

const DEFAULT_PREFS: LocalPrefs = {
  theme: 'system',
  accent: '#d7f36b',
  language: 'system',
  seenIntro: false,
  supabaseUrl: ENV_SUPABASE_URL,
  supabaseKey: ENV_SUPABASE_KEY,
};

interface SyncState {
  since: Record<Kind, number>;
  dirty: Record<Kind, string[]>;
  /** The family last synced with, and how far its shared rows are synced. */
  familyId?: string | null;
  familySince?: number;
}

const EMPTY_SYNC: SyncState = {
  since: { recipe: 0, cook: 0, profile: 0, stash: 0, product: 0, log: 0, plan: 0 },
  dirty: { recipe: [], cook: [], profile: [], stash: [], product: [], log: [], plan: [] },
};

export interface Reward {
  xp: number;
  coins: number;
  lines: string[];
  levelBefore: number;
  /** Set by logCook: the new cooking-log entry. */
  cookId?: string;
}

interface Store {
  ready: boolean;
  recipes: Recipe[];
  cooks: CookEntry[];
  profile: Profile;
  prefs: LocalPrefs;
  // recipes
  getRecipe(id: string): Recipe | undefined;
  saveRecipe(draft: RecipeDraft, id?: string): Promise<{ id: string; reward: Reward | null }>;
  deleteRecipe(id: string): void;
  /** Change a saved recipe without touching its created date (swaps, My version…). */
  updateRecipe(id: string, patch: Partial<Recipe>): void;
  // stash & shopping list
  stash: StashItem[];
  putStash(items: StashItem[]): void;
  removeStash(ids: string[]): void;
  addToGrab(recipe: Recipe, ingredients: Ingredient[], factor: number): { added: number; skipped: number };
  /** Take what a cook used out of the stash. Returns the old items, for Undo. */
  takeFromStash(used: Ingredient[], factor: number): StashItem[];
  /** Move items between your own list/Stash and the family's. */
  moveStash(ids: string[], toFamily: boolean): void;
  // family
  family: FamilyInfo | null;
  /** 'setup' when the database doesn't have the family tables yet. */
  familyProblem: 'setup' | null;
  /** Where new items go right now: the family's id, or null for your own. */
  shopTarget: string | null;
  startFamily(name: string): Promise<void>;
  /** Put a copy of a recipe online and get its share code (needs signing in). */
  shareRecipe(id: string): Promise<string>;
  /** A recipe someone shared with you, by its code (no sign-in needed). */
  fetchShared(code: string): Promise<unknown | null>;
  joinFamilyCode(code: string): Promise<void>;
  leaveMyFamily(): Promise<void>;
  // products
  products: Product[];
  putProduct(p: Product): void;
  removeProduct(id: string): void;
  updateCook(id: string, patch: Partial<CookEntry>): void;
  // Meal planner
  plans: PlanEntry[];
  putPlan(entry: PlanEntry): void;
  removePlan(id: string): void;
  // Stats log: eating out and workouts
  logs: LogEntry[];
  putLog(entry: LogEntry): void;
  removeLog(id: string): void;
  /** Add logs from Health Connect, skipping ones already imported (or deleted). Returns how many were new. */
  importLogs(entries: LogEntry[]): number;
  /** Eat leftover portions later: logs it and gives a little XP. */
  eatLeftover(id: string, portions: number): Reward;
  /** Extra side made with a meal goes to Cooked as leftovers (no XP). */
  addSideLeftovers(entries: Omit<CookEntry, 'id' | 'updatedAt' | 'firstTime' | 'side'>[]): void;
  /** Take a cook out of the log (its leftovers go too). */
  removeCook(id: string): void;
  /** Take one "Ate" of leftovers out of your history (the food stays eaten). */
  removeEat(cookId: string, index: number): void;
  /** Clear the cooking log and Stats log (recipes, XP and Cookaroos stay). */
  clearHistory(): void;
  // cooking
  logCook(entry: Omit<CookEntry, 'id' | 'updatedAt' | 'firstTime'>): Reward;
  // profile & prefs
  updateProfile(patch: Partial<Omit<Profile, 'id' | 'updatedAt'>>): void;
  updatePrefs(patch: Partial<LocalPrefs>): void;
  // drafts handed from "Add" to "Review"
  draft: RecipeDraft | null;
  setDraft(d: RecipeDraft | null): void;
  // sync
  session: Session | null;
  syncStatus: 'off' | 'idle' | 'syncing' | 'error';
  syncError: string | null;
  lastSyncedAt: number | null;
  syncNow(): Promise<void>;
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string): Promise<'signed-in' | 'check-email'>;
  signOut(): Promise<void>;
}

const Ctx = createContext<Store | null>(null);

async function load<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

async function loadList<T>(key: string): Promise<T[]> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

function save(key: string, value: unknown) {
  AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => {});
}

export function newId(): string {
  return Crypto.randomUUID();
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [cooks, setCooks] = useState<CookEntry[]>([]);
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [prefs, setPrefs] = useState<LocalPrefs>(DEFAULT_PREFS);
  const [stash, setStash] = useState<StashItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [plans, setPlans] = useState<PlanEntry[]>([]);
  const [draft, setDraft] = useState<RecipeDraft | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [syncStatus, setSyncStatus] = useState<Store['syncStatus']>('off');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [family, setFamily] = useState<FamilyInfo | null>(null);
  const [familyProblem, setFamilyProblem] = useState<'setup' | null>(null);
  const familyRef = useRef(family);
  familyRef.current = family;

  // Refs mirror state so async sync code always sees the latest values.
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const tr: typeof translate extends (l: never, ...rest: infer R) => infer O ? (...a: R) => O : never = (key, vars) =>
    translate(resolveLang(prefsRef.current.language), key, vars);
  const recipesRef = useRef(recipes);
  const cooksRef = useRef(cooks);
  const profileRef = useRef(profile);
  const syncRef = useRef<SyncState>(EMPTY_SYNC);
  const syncing = useRef(false);
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stashRef = useRef(stash);
  const productsRef = useRef(products);
  const logsRef = useRef(logs);
  logsRef.current = logs;
  const plansRef = useRef(plans);
  plansRef.current = plans;
  stashRef.current = stash;
  productsRef.current = products;
  recipesRef.current = recipes;
  cooksRef.current = cooks;
  profileRef.current = profile;

  // ---- load from device ----
  useEffect(() => {
    (async () => {
      const fam = await load<{ value: FamilyInfo | null }>(KEYS.family, { value: null });
      familyRef.current = fam.value;
      setFamily(fam.value);
      const [r, c, p, pr, s, st, pd, lg, pl] = await Promise.all([
        loadList<Recipe>(KEYS.recipes),
        loadList<CookEntry>(KEYS.cooks),
        load<Profile>(KEYS.profile, DEFAULT_PROFILE),
        load<LocalPrefs>(KEYS.prefs, DEFAULT_PREFS),
        load<SyncState>(KEYS.sync, EMPTY_SYNC),
        loadList<StashItem>(KEYS.stash),
        loadList<Product>(KEYS.products),
        loadList<LogEntry>(KEYS.logs),
        loadList<PlanEntry>(KEYS.plans),
      ]);
      setLogs(lg);
      setPlans(pl);
      setStash(st);
      setProducts(pd);
      setRecipes(r);
      setCooks(c);
      setProfile(withDefaults(p));
      setPrefs({
        ...pr,
        // Built-in details always win, so every device uses the same project.
        supabaseUrl: BUILT_IN_SUPABASE ? ENV_SUPABASE_URL : pr.supabaseUrl,
        supabaseKey: BUILT_IN_SUPABASE ? ENV_SUPABASE_KEY : pr.supabaseKey,
      });
      // Older saves don't know the newer kinds yet.
      syncRef.current = {
        since: { ...EMPTY_SYNC.since, ...s.since },
        dirty: { ...EMPTY_SYNC.dirty, ...s.dirty },
      };
      setReady(true);
    })();
  }, []);

  const sb = useMemo(() => getSupabase(prefs.supabaseUrl, prefs.supabaseKey), [prefs.supabaseUrl, prefs.supabaseKey]);

  // ---- auth session ----
  useEffect(() => {
    if (!sb) {
      setSession(null);
      setSyncStatus('off');
      return;
    }
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, [sb]);

  const markDirty = useCallback((kind: Kind, id: string) => {
    const s = syncRef.current;
    if (!s.dirty[kind].includes(id)) {
      syncRef.current = { ...s, dirty: { ...s.dirty, [kind]: [...s.dirty[kind], id] } };
      save(KEYS.sync, syncRef.current);
    }
  }, []);

  // ---- sync ----
  const syncNow = useCallback(async () => {
    if (!sb || !session || syncing.current) return;
    syncing.current = true;
    setSyncStatus('syncing');
    try {
      // Photos first: swap local photos for cloud links, so only links get synced.
      const uploaded = new Map<string, string>();
      const recPhotos = await movePhotosToCloud(sb, session.user.id, recipesRef.current, uploaded);
      if (recPhotos.changed.length) {
        const byId = new Map(recPhotos.changed.map((x) => [x.id, x]));
        const next = recipesRef.current.map((x) => byId.get(x.id) ?? x);
        recipesRef.current = next;
        setRecipes(next);
        save(KEYS.recipes, next);
        recPhotos.changed.forEach((x) => markDirty('recipe', x.id));
      }
      const cookPhotos = recPhotos.error ? null : await movePhotosToCloud(sb, session.user.id, cooksRef.current, uploaded);
      if (cookPhotos?.changed.length) {
        const byId = new Map(cookPhotos.changed.map((x) => [x.id, x]));
        const next = cooksRef.current.map((x) => byId.get(x.id) ?? x);
        cooksRef.current = next;
        setCooks(next);
        save(KEYS.cooks, next);
        cookPhotos.changed.forEach((x) => markDirty('cook', x.id));
      }
      const s = syncRef.current;
      const snap = (items: SyncMeta[]) => new Map(items.map((x) => [x.id, x.updatedAt]));
      const snapshot: Record<Kind, Map<string, number>> = {
        recipe: snap(recipesRef.current),
        cook: snap(cooksRef.current),
        profile: snap([profileRef.current]),
        stash: snap(stashRef.current),
        product: snap(productsRef.current),
        log: snap(logsRef.current),
        plan: snap(plansRef.current),
      };
      const rec = await syncKind(sb, 'recipe', recipesRef.current, s.since.recipe, new Set(s.dirty.recipe));
      const ck = await syncKind(sb, 'cook', cooksRef.current, s.since.cook, new Set(s.dirty.cook));
      const pr = await syncKind(sb, 'profile', [profileRef.current], s.since.profile, new Set(s.dirty.profile));
      // Which family are we in now? (Someone may have left or joined on another device.)
      let fam = familyRef.current;
      try {
        fam = await fetchFamily(sb);
        setFamilyProblem(null);
      } catch (e) {
        if (e instanceof FamilySetupError) {
          fam = null;
          setFamilyProblem('setup');
        } else throw e;
      }
      const famChanged = (fam?.id ?? null) !== (s.familyId ?? null);
      if (JSON.stringify(fam) !== JSON.stringify(familyRef.current)) {
        familyRef.current = fam;
        setFamily(fam);
        save(KEYS.family, { value: fam });
      }
      const st = await syncKind(sb, 'stash', stashRef.current.filter((x) => !x.family), s.since.stash, new Set(s.dirty.stash));
      const fst = fam
        ? await syncKind(
            sb,
            'stash',
            stashRef.current.filter((x) => x.family === fam.id),
            famChanged ? 0 : s.familySince ?? 0,
            new Set(s.dirty.stash),
            fam.id,
          )
        : null;
      // Items of a family you're no longer in are dropped from this device.
      const stashMerged = [...st.merged, ...(fst?.merged ?? [])];
      const stashChanged = st.pulled > 0 || (fst?.pulled ?? 0) > 0 || stashMerged.length !== stashRef.current.length;
      const pd = await syncKind(sb, 'product', productsRef.current, s.since.product, new Set(s.dirty.product));
      const lgs = await syncKind(sb, 'log', logsRef.current, s.since.log, new Set(s.dirty.log));
      const pls = await syncKind(sb, 'plan', plansRef.current, s.since.plan, new Set(s.dirty.plan));
      if (pls.pulled) {
        plansRef.current = pls.merged;
        setPlans(pls.merged);
        save(KEYS.plans, pls.merged);
      }
      if (lgs.pulled) {
        logsRef.current = lgs.merged;
        setLogs(lgs.merged);
        save(KEYS.logs, lgs.merged);
      }
      if (stashChanged) {
        stashRef.current = stashMerged;
        setStash(stashMerged);
        save(KEYS.stash, stashMerged);
      }
      // Keep your name in the family list current.
      if (fam && session) {
        const meName = profileRef.current.name;
        if (meName && fam.members.find((m) => m.userId === session.user.id)?.name !== meName) {
          renameInFamily(sb, session.user.id, meName).catch(() => {});
        }
      }
      if (pd.pulled) {
        productsRef.current = pd.merged;
        setProducts(pd.merged);
        save(KEYS.products, pd.merged);
      }
      if (rec.pulled) {
        recipesRef.current = rec.merged;
        setRecipes(rec.merged);
        save(KEYS.recipes, rec.merged);
      }
      if (ck.pulled) {
        cooksRef.current = ck.merged;
        setCooks(ck.merged);
        save(KEYS.cooks, ck.merged);
      }
      const me = pr.merged.find((x) => x.id === 'me');
      if (pr.pulled && me) {
        const merged = withDefaults(me);
        profileRef.current = merged;
        setProfile(merged);
        save(KEYS.profile, merged);
      }
      // Anything edited again while this sync ran stays dirty for next time.
      const latest = syncRef.current;
      const keep = (kind: Kind, items: SyncMeta[]) =>
        latest.dirty[kind].filter((id) => {
          if (!s.dirty[kind].includes(id)) return true;
          const now = items.find((x) => x.id === id)?.updatedAt ?? 0;
          return now !== snapshot[kind].get(id);
        });
      syncRef.current = {
        since: { recipe: rec.newSince, cook: ck.newSince, profile: pr.newSince, stash: st.newSince, product: pd.newSince, log: lgs.newSince, plan: pls.newSince },
        dirty: {
          recipe: keep('recipe', recipesRef.current),
          cook: keep('cook', cooksRef.current),
          profile: keep('profile', [profileRef.current]),
          stash: keep('stash', stashRef.current),
          product: keep('product', productsRef.current),
          log: keep('log', logsRef.current),
          plan: keep('plan', plansRef.current),
        },
        familyId: fam?.id ?? null,
        familySince: fst ? fst.newSince : 0,
      };
      save(KEYS.sync, syncRef.current);
      setSyncError(null);
      setSyncStatus('idle');
      setLastSyncedAt(Date.now());
    } catch (e) {
      setSyncError(e instanceof Error ? e.message : String(e));
      setSyncStatus('error');
    } finally {
      syncing.current = false;
    }
  }, [sb, session, markDirty]);

  const scheduleSync = useCallback(() => {
    if (syncTimer.current) clearTimeout(syncTimer.current);
    syncTimer.current = setTimeout(() => {
      syncNow();
    }, 1500);
  }, [syncNow]);

  // Sync on sign-in, when the app comes back to the foreground, and every 2 minutes.
  useEffect(() => {
    if (!ready || !session) return;
    syncNow();
    const sub = AppState.addEventListener('change', (st) => st === 'active' && syncNow());
    const iv = setInterval(syncNow, 120000);
    return () => {
      sub.remove();
      clearInterval(iv);
    };
  }, [ready, session, syncNow]);

  // ---- mutations ----
  const writeRecipes = useCallback((next: Recipe[]) => {
    recipesRef.current = next;
    setRecipes(next);
    save(KEYS.recipes, next);
  }, []);

  const writeProfile = useCallback(
    (next: Profile) => {
      profileRef.current = next;
      setProfile(next);
      save(KEYS.profile, next);
      markDirty('profile', 'me');
      scheduleSync();
    },
    [markDirty, scheduleSync],
  );

  /** Give XP/coins, auto-claim any finished quests, return a summary. */
  const grant = useCallback(
    (base: { xp: number; coins: number; lines: string[] }, nextRecipes: Recipe[], nextCooks: CookEntry[]): Reward => {
      const p = profileRef.current;
      let xp = base.xp;
      let coins = base.coins;
      const lines = [...base.lines];
      const claimed = [...p.claimedQuests];
      for (const q of allQuests(nextRecipes, nextCooks)) {
        if (q.done && !claimed.includes(q.id)) {
          claimed.push(q.id);
          xp += q.xp;
          coins += q.coins;
          lines.push(tr('reward.quest', { title: tr(`quest.${q.key}` as 'quest.cook-3'), xp: q.xp, coins: q.coins }));
        }
      }
      const levelBefore = levelFromXp(p.xp).level;
      writeProfile({
        ...p,
        xp: p.xp + xp,
        coins: p.coins + coins,
        // Level claims are kept forever; old quest ids are trimmed.
        claimedQuests: [...claimed.filter((id) => id.startsWith('level:')), ...claimed.filter((id) => !id.startsWith('level:')).slice(-80)],
        updatedAt: Date.now(),
      });
      return { xp, coins, lines, levelBefore };
    },
    [writeProfile],
  );

  const saveRecipe = useCallback<Store['saveRecipe']>(
    async (d, id) => {
      const now = Date.now();
      const existing = id ? recipesRef.current.find((r) => r.id === id) : undefined;
      const recipe: Recipe = {
        ...d,
        // Editing keeps your version; swap picks reset since ingredients may have moved.
        myVersion: existing?.myVersion ?? null,
        useMyVersion: existing?.useMyVersion ?? false,
        activeSwaps: {},
        id: existing?.id ?? newId(),
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
        deleted: false,
      };
      const next = existing
        ? recipesRef.current.map((r) => (r.id === recipe.id ? recipe : r))
        : [recipe, ...recipesRef.current];
      writeRecipes(next);
      markDirty('recipe', recipe.id);
      scheduleSync();
      const reward = existing
        ? null
        : grant({ ...REWARDS.addRecipe, lines: [tr('reward.saved', { xp: REWARDS.addRecipe.xp })] }, next, cooksRef.current);
      return { id: recipe.id, reward };
    },
    [writeRecipes, markDirty, scheduleSync, grant],
  );

  const deleteRecipe = useCallback(
    (id: string) => {
      const next = recipesRef.current.map((r) => (r.id === id ? { ...r, deleted: true, updatedAt: Date.now() } : r));
      writeRecipes(next);
      markDirty('recipe', id);
      scheduleSync();
    },
    [writeRecipes, markDirty, scheduleSync],
  );

  const updateRecipe = useCallback<Store['updateRecipe']>(
    (id, patch) => {
      const next = recipesRef.current.map((r) => (r.id === id ? { ...r, ...patch, id, updatedAt: Date.now() } : r));
      writeRecipes(next);
      markDirty('recipe', id);
      scheduleSync();
    },
    [writeRecipes, markDirty, scheduleSync],
  );

  // ---- stash ----
  const putStash = useCallback<Store['putStash']>(
    (items) => {
      if (!items.length) return;
      const byId = new Map(stashRef.current.map((x) => [x.id, x]));
      for (const it of items) {
        byId.set(it.id, it);
        markDirty('stash', it.id);
      }
      const next = [...byId.values()];
      stashRef.current = next;
      setStash(next);
      save(KEYS.stash, next);
      scheduleSync();
    },
    [markDirty, scheduleSync],
  );

  const removeStash = useCallback<Store['removeStash']>(
    (ids) => {
      const now = Date.now();
      putStash(stashRef.current.filter((x) => ids.includes(x.id)).map((x) => ({ ...x, deleted: true, updatedAt: now })));
    },
    [putStash],
  );

  const shopTarget = family && profile.shopTo !== 'mine' ? family.id : null;
  const shopTargetRef = useRef(shopTarget);
  shopTargetRef.current = shopTarget;

  const addToGrab = useCallback<Store['addToGrab']>(
    (recipe, ingredients, factor) => {
      const plan = planGrab(stashRef.current, recipe, ingredients, factor, Date.now(), newId, {
        family: shopTargetRef.current,
        by: profileRef.current.name,
      });
      putStash(plan.items);
      return { added: plan.added, skipped: plan.skipped };
    },
    [putStash],
  );

  const takeFromStash = useCallback<Store['takeFromStash']>(
    (used, factor) => {
      const changed = planUse(stashRef.current, used, factor, Date.now());
      const before = changed.map((c) => stashRef.current.find((x) => x.id === c.id)!).filter(Boolean);
      putStash(changed);
      return before;
    },
    [putStash],
  );

  const moveStash = useCallback<Store['moveStash']>(
    (ids, toFamily) => {
      const fam = familyRef.current;
      if (toFamily && !fam) return;
      const now = Date.now();
      const out: StashItem[] = [];
      for (const x of stashRef.current) {
        if (!ids.includes(x.id) || x.deleted || !!x.family === toFamily) continue;
        // A new copy on the other list, and the old one removed.
        out.push({ ...x, deleted: true, updatedAt: now });
        const { family: _f, addedBy: _b, ...rest } = x;
        out.push({ ...rest, id: newId(), updatedAt: now, ...(toFamily && fam ? { family: fam.id, addedBy: profileRef.current.name } : {}) });
      }
      putStash(out);
    },
    [putStash],
  );

  // ---- family ----
  const afterFamilyChange = useCallback(
    (fam: FamilyInfo | null) => {
      familyRef.current = fam;
      setFamily(fam);
      save(KEYS.family, { value: fam });
      if (!fam) {
        // Shared items stay with the family.
        const mine = stashRef.current.filter((x) => !x.family);
        stashRef.current = mine;
        setStash(mine);
        save(KEYS.stash, mine);
      }
      syncNow();
    },
    [syncNow],
  );

  const startFamily = useCallback<Store['startFamily']>(
    async (name) => {
      if (!sb) return;
      afterFamilyChange(await createFamily(sb, name, profileRef.current.name));
    },
    [sb, afterFamilyChange],
  );

  const shareRecipe = useCallback<Store['shareRecipe']>(
    async (id) => {
      const r = recipesRef.current.find((x) => x.id === id);
      if (!sb || !r) throw new Error('not signed in');
      return shareRecipeOnline(sb, sharedCopy(r, profileRef.current.name));
    },
    [sb],
  );

  const fetchShared = useCallback<Store['fetchShared']>(
    async (code) => {
      if (!sb) throw new Error('no database');
      return getSharedRecipe(sb, code);
    },
    [sb],
  );

  const joinFamilyCode = useCallback<Store['joinFamilyCode']>(
    async (code) => {
      if (!sb) return;
      afterFamilyChange(await joinFamily(sb, code, profileRef.current.name));
    },
    [sb, afterFamilyChange],
  );

  const leaveMyFamily = useCallback<Store['leaveMyFamily']>(async () => {
    if (!sb) return;
    await leaveFamily(sb);
    afterFamilyChange(null);
  }, [sb, afterFamilyChange]);

  // ---- products ----
  const putProduct = useCallback<Store['putProduct']>(
    (p) => {
      const exists = productsRef.current.some((x) => x.id === p.id);
      const next = exists ? productsRef.current.map((x) => (x.id === p.id ? p : x)) : [p, ...productsRef.current];
      productsRef.current = next;
      setProducts(next);
      save(KEYS.products, next);
      markDirty('product', p.id);
      scheduleSync();
    },
    [markDirty, scheduleSync],
  );

  const removeProduct = useCallback<Store['removeProduct']>(
    (id) => {
      const p = productsRef.current.find((x) => x.id === id);
      if (p) putProduct({ ...p, deleted: true, updatedAt: Date.now() });
    },
    [putProduct],
  );

  const putLog = useCallback<Store['putLog']>(
    (entry) => {
      const exists = logsRef.current.some((x) => x.id === entry.id);
      const next = exists ? logsRef.current.map((x) => (x.id === entry.id ? entry : x)) : [entry, ...logsRef.current];
      logsRef.current = next;
      setLogs(next);
      save(KEYS.logs, next);
      markDirty('log', entry.id);
      scheduleSync();
    },
    [markDirty, scheduleSync],
  );

  const putPlan = useCallback<Store['putPlan']>(
    (entry) => {
      const exists = plansRef.current.some((x) => x.id === entry.id);
      const next = exists ? plansRef.current.map((x) => (x.id === entry.id ? entry : x)) : [...plansRef.current, entry];
      plansRef.current = next;
      setPlans(next);
      save(KEYS.plans, next);
      markDirty('plan', entry.id);
      scheduleSync();
    },
    [markDirty, scheduleSync],
  );

  const removePlan = useCallback<Store['removePlan']>(
    (id) => {
      const x = plansRef.current.find((p) => p.id === id);
      if (x) putPlan({ ...x, deleted: true, updatedAt: Date.now() });
    },
    [putPlan],
  );

  const importLogs = useCallback<Store['importLogs']>(
    (entries) => {
      const known = new Set(logsRef.current.map((l) => l.id));
      const fresh = entries.filter((e) => !known.has(e.id));
      if (!fresh.length) return 0;
      const next = [...fresh, ...logsRef.current];
      logsRef.current = next;
      setLogs(next);
      save(KEYS.logs, next);
      fresh.forEach((e) => markDirty('log', e.id));
      scheduleSync();
      return fresh.length;
    },
    [markDirty, scheduleSync],
  );

  const removeLog = useCallback<Store['removeLog']>(
    (id) => {
      const l = logsRef.current.find((x) => x.id === id);
      if (l) putLog({ ...l, deleted: true, updatedAt: Date.now() });
    },
    [putLog],
  );

  const writeCooks = useCallback(
    (next: CookEntry[], id: string) => {
      cooksRef.current = next;
      setCooks(next);
      save(KEYS.cooks, next);
      markDirty('cook', id);
      scheduleSync();
    },
    [markDirty, scheduleSync],
  );

  const updateCook = useCallback<Store['updateCook']>(
    (id, patch) => {
      writeCooks(
        cooksRef.current.map((c) => (c.id === id ? { ...c, ...patch, id, updatedAt: Date.now() } : c)),
        id,
      );
    },
    [writeCooks],
  );

  const eatLeftover = useCallback<Store['eatLeftover']>(
    (id, portions) => {
      const now = Date.now();
      const next = cooksRef.current.map((c) =>
        c.id === id ? { ...c, eats: [...(c.eats ?? []), { at: now, portions }], updatedAt: now } : c,
      );
      writeCooks(next, id);
      return grant(
        { ...REWARDS.eatLeftover, lines: [tr('reward.leftover', { xp: REWARDS.eatLeftover.xp })] },
        recipesRef.current,
        next,
      );
    },
    [writeCooks, grant],
  );

  const logCook = useCallback<Store['logCook']>(
    (e) => {
      const firstTime = !cooksRef.current.some((c) => !c.deleted && !c.side && c.recipeId === e.recipeId);
      const recipe = recipesRef.current.find((r) => r.id === e.recipeId);
      const entry: CookEntry = { keepsDays: recipe ? keepsDaysFor(recipe) : undefined, ...e, id: newId(), updatedAt: Date.now(), firstTime };
      const next = [entry, ...cooksRef.current];
      cooksRef.current = next;
      setCooks(next);
      save(KEYS.cooks, next);
      markDirty('cook', entry.id);
      scheduleSync();
      const lines = [tr('reward.finished', { xp: REWARDS.finishCooking.xp, coins: REWARDS.finishCooking.coins })];
      let xp = REWARDS.finishCooking.xp;
      if (firstTime) {
        xp += REWARDS.firstTimeBonus.xp;
        lines.push(tr('reward.firstTime', { xp: REWARDS.firstTimeBonus.xp }));
      }
      return { ...grant({ xp, coins: REWARDS.finishCooking.coins, lines }, recipesRef.current, next), cookId: entry.id };
    },
    [markDirty, scheduleSync, grant],
  );

  const addSideLeftovers = useCallback<Store['addSideLeftovers']>(
    (entries) => {
      if (!entries.length) return;
      const now = Date.now();
      const made: CookEntry[] = entries.map((e) => ({ ...e, id: newId(), updatedAt: now, firstTime: false, side: true }));
      const next = [...made, ...cooksRef.current];
      cooksRef.current = next;
      setCooks(next);
      save(KEYS.cooks, next);
      made.forEach((m) => markDirty('cook', m.id));
      scheduleSync();
    },
    [markDirty, scheduleSync],
  );

  const removeCook = useCallback<Store['removeCook']>((id) => updateCook(id, { deleted: true }), [updateCook]);

  const removeEat = useCallback<Store['removeEat']>(
    (cookId, index) => {
      const c = cooksRef.current.find((x) => x.id === cookId);
      if (c) updateCook(cookId, { eats: (c.eats ?? []).map((e, i) => (i === index ? { ...e, hidden: true } : e)) });
    },
    [updateCook],
  );

  const clearHistory = useCallback<Store['clearHistory']>(() => {
    const now = Date.now();
    const cooksNext = cooksRef.current.map((c) => (c.deleted ? c : { ...c, deleted: true, updatedAt: now }));
    cooksRef.current = cooksNext;
    setCooks(cooksNext);
    save(KEYS.cooks, cooksNext);
    cooksNext.forEach((c) => markDirty('cook', c.id));
    const logsNext = logsRef.current.map((l) => (l.deleted ? l : { ...l, deleted: true, updatedAt: now }));
    logsRef.current = logsNext;
    setLogs(logsNext);
    save(KEYS.logs, logsNext);
    logsNext.forEach((l) => markDirty('log', l.id));
    scheduleSync();
  }, [markDirty, scheduleSync]);

  const updateProfile = useCallback<Store['updateProfile']>(
    (patch) => writeProfile({ ...profileRef.current, ...patch, updatedAt: Date.now() }),
    [writeProfile],
  );

  const updatePrefs = useCallback<Store['updatePrefs']>((patch) => {
    setPrefs((p) => {
      const next = { ...p, ...patch };
      save(KEYS.prefs, next);
      return next;
    });
  }, []);

  const signIn = useCallback<Store['signIn']>(
    async (email, password) => {
      if (!sb) throw new Error('Add your Supabase details first.');
      const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw new Error(error.message);
    },
    [sb],
  );

  const signUp = useCallback<Store['signUp']>(
    async (email, password) => {
      if (!sb) throw new Error('Add your Supabase details first.');
      const { data, error } = await sb.auth.signUp({ email: email.trim(), password });
      if (error) throw new Error(error.message);
      return data.session ? 'signed-in' : 'check-email';
    },
    [sb],
  );

  const signOut = useCallback(async () => {
    await sb?.auth.signOut();
    // Next sign-in (maybe a different account) starts a fresh merge.
    syncRef.current = {
      since: { ...EMPTY_SYNC.since },
      dirty: syncRef.current.dirty,
    };
    save(KEYS.sync, syncRef.current);
    // The family belongs to the account, so its shared items leave with it.
    familyRef.current = null;
    setFamily(null);
    save(KEYS.family, { value: null });
    const mine = stashRef.current.filter((x) => !x.family);
    stashRef.current = mine;
    setStash(mine);
    save(KEYS.stash, mine);
  }, [sb]);

  const visibleRecipes = useMemo(
    () => recipes.filter((r) => !r.deleted).sort((a, b) => b.createdAt - a.createdAt),
    [recipes],
  );
  const visibleCooks = useMemo(() => cooks.filter((c) => !c.deleted), [cooks]);
  const visibleLogs = useMemo(() => logs.filter((x) => !x.deleted), [logs]);
  const visiblePlans = useMemo(() => plans.filter((x) => !x.deleted), [plans]);
  const visibleStash = useMemo(() => stash.filter((x) => !x.deleted), [stash]);
  const visibleProducts = useMemo(() => products.filter((x) => !x.deleted).sort((a, b) => a.name.localeCompare(b.name)), [products]);

  const value: Store = {
    addSideLeftovers,
    removeCook,
    removeEat,
    clearHistory,
    moveStash,
    family,
    familyProblem,
    shopTarget,
    startFamily,
    shareRecipe,
    fetchShared,
    joinFamilyCode,
    leaveMyFamily,
    ready,
    recipes: visibleRecipes,
    cooks: visibleCooks,
    profile,
    prefs,
    getRecipe: (id) => recipes.find((r) => r.id === id && !r.deleted),
    saveRecipe,
    deleteRecipe,
    updateRecipe,
    stash: visibleStash,
    putStash,
    removeStash,
    addToGrab,
    takeFromStash,
    products: visibleProducts,
    putProduct,
    removeProduct,
    updateCook,
    eatLeftover,
    plans: visiblePlans,
    putPlan,
    removePlan,
    logs: visibleLogs,
    putLog,
    removeLog,
    importLogs,
    logCook,
    updateProfile,
    updatePrefs,
    draft,
    setDraft,
    session,
    syncStatus: !sb || !session ? 'off' : syncStatus,
    syncError,
    lastSyncedAt,
    syncNow,
    signIn,
    signUp,
    signOut,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}
