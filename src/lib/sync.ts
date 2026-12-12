// Cloud sync through Supabase (free tier). The app works fully offline;
// when you're signed in, it merges your data with the cloud copy so your
// phone and PC see the same recipes. For each item the newest edit wins.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { SyncMeta } from './types';

export type Kind = 'recipe' | 'cook' | 'profile' | 'stash' | 'product' | 'log' | 'plan';

let client: SupabaseClient | null = null;
let clientKey = '';

export function getSupabase(url: string, key: string): SupabaseClient | null {
  if (!url || !key) return null;
  const k = `${url}|${key}`;
  if (client && clientKey === k) return client;
  client = createClient(url.trim(), key.trim(), {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
  clientKey = k;
  return client;
}

interface Row {
  kind: Kind;
  id: string;
  data: unknown;
  updated_at: number;
  deleted: boolean;
}

export interface SyncResult<T> {
  /** Merged items to keep locally. */
  merged: T[];
  /** How many items came down / went up. */
  pulled: number;
  pushed: number;
  /** Pass this as `since` next time. */
  newSince: number;
}

/**
 * Two-way merge for one kind of item. Personal-scale data (hundreds of rows),
 * so we simply fetch everything changed since the last sync and push anything
 * newer locally.
 */
export async function syncKind<T extends SyncMeta>(
  sb: SupabaseClient,
  kind: Kind,
  local: T[],
  since: number,
  /** Ids changed on this device since the last successful sync. */
  dirty: Set<string>,
  /** Sync with a family's shared rows instead of your own. */
  familyId?: string,
): Promise<SyncResult<T>> {
  const table = familyId ? 'family_items' : 'items';
  let query = sb.from(table).select('kind,id,data,updated_at,deleted').eq('kind', kind).gt('updated_at', since);
  if (familyId) query = query.eq('family_id', familyId);
  const { data, error } = await query;
  if (error) throw new Error(error.message);

  const byId = new Map<string, T>(local.map((x) => [x.id, x]));
  let pulled = 0;
  for (const row of (data ?? []) as Row[]) {
    const mine = byId.get(row.id);
    if (!mine || row.updated_at > mine.updatedAt) {
      byId.set(row.id, { ...(row.data as T), id: row.id, updatedAt: row.updated_at, deleted: row.deleted });
      pulled++;
    }
  }

  const remote = new Map<string, number>(((data ?? []) as Row[]).map((r) => [r.id, r.updated_at]));
  const toPush = [...byId.values()].filter(
    (x) => (since === 0 || dirty.has(x.id)) && (remote.get(x.id) ?? 0) < x.updatedAt,
  );
  if (toPush.length) {
    const rows = toPush.map((x) => ({
      ...(familyId ? { family_id: familyId } : {}),
      kind,
      id: x.id,
      data: x,
      updated_at: x.updatedAt,
      deleted: !!x.deleted,
    }));
    for (let i = 0; i < rows.length; i += 200) {
      const { error: upErr } = await sb
        .from(table)
        .upsert(rows.slice(i, i + 200), { onConflict: familyId ? 'family_id,kind,id' : 'user_id,kind,id' });
      if (upErr) throw new Error(upErr.message);
    }
  }
  let newSince = since;
  for (const row of (data ?? []) as Row[]) newSince = Math.max(newSince, row.updated_at);
  return { merged: [...byId.values()], pulled, pushed: toPush.length, newSince };
}

// ---- family ----

export interface FamilyInfo {
  id: string;
  name: string;
  code: string;
  members: { userId: string; name: string }[];
}

/** Thrown when the family tables haven't been added to the database yet. */
export class FamilySetupError extends Error {}

function familyError(message: string): Error {
  if (/family|my_family|schema cache|does not exist/i.test(message) && /not find|does not exist|schema cache/i.test(message))
    return new FamilySetupError(message);
  return new Error(message);
}

/** The family you belong to, or null. */
export async function fetchFamily(sb: SupabaseClient): Promise<FamilyInfo | null> {
  const { data: fams, error } = await sb.from('families').select('id,name,code').limit(1);
  if (error) throw familyError(error.message);
  const f = fams?.[0];
  if (!f) return null;
  const { data: mem, error: mErr } = await sb.from('family_members').select('user_id,name,joined_at').eq('family_id', f.id).order('joined_at');
  if (mErr) throw familyError(mErr.message);
  return {
    id: f.id,
    name: f.name,
    code: f.code,
    members: (mem ?? []).map((m: { user_id: string; name: string }) => ({ userId: m.user_id, name: m.name })),
  };
}

export async function createFamily(sb: SupabaseClient, name: string, member: string): Promise<FamilyInfo | null> {
  const { error } = await sb.rpc('create_family', { p_name: name, p_member: member });
  if (error) throw familyError(error.message);
  return fetchFamily(sb);
}

export async function joinFamily(sb: SupabaseClient, code: string, member: string): Promise<FamilyInfo | null> {
  const { error } = await sb.rpc('join_family', { p_code: code, p_member: member });
  if (error) throw familyError(error.message);
  return fetchFamily(sb);
}

export async function leaveFamily(sb: SupabaseClient): Promise<void> {
  const { error } = await sb.rpc('leave_family');
  if (error) throw familyError(error.message);
}

/** Keep your name in the family list up to date. */
export async function renameInFamily(sb: SupabaseClient, userId: string, name: string): Promise<void> {
  await sb.from('family_members').update({ name }).eq('user_id', userId);
}

// ---- Sharing a recipe with a link ----

/** Thrown when the database doesn't have the sharing functions yet (schema.sql not re-run). */
export class ShareSetupError extends Error {}

function shareError(message: string): Error {
  return /share_recipe|get_shared_recipe|function .* does not exist|schema cache/i.test(message) ? new ShareSetupError(message) : new Error(message);
}

/** Saves a copy of the recipe online and returns its share code. */
export async function shareRecipeOnline(sb: SupabaseClient, data: unknown): Promise<string> {
  const { data: code, error } = await sb.rpc('share_recipe', { p_data: data });
  if (error) throw shareError(error.message);
  return String(code);
}

/** The shared recipe for a code, or null if there's none. Works without signing in. */
export async function getSharedRecipe(sb: SupabaseClient, code: string): Promise<unknown | null> {
  const { data, error } = await sb.rpc('get_shared_recipe', { p_code: code });
  if (error) throw shareError(error.message);
  return data ?? null;
}
