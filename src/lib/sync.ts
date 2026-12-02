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
): Promise<SyncResult<T>> {
  const { data, error } = await sb
    .from('items')
    .select('kind,id,data,updated_at,deleted')
    .eq('kind', kind)
    .gt('updated_at', since);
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
      kind,
      id: x.id,
      data: x,
      updated_at: x.updatedAt,
      deleted: !!x.deleted,
    }));
    for (let i = 0; i < rows.length; i += 200) {
      const { error: upErr } = await sb.from('items').upsert(rows.slice(i, i + 200), { onConflict: 'user_id,kind,id' });
      if (upErr) throw new Error(upErr.message);
    }
  }
  let newSince = since;
  for (const row of (data ?? []) as Row[]) newSince = Math.max(newSince, row.updated_at);
  return { merged: [...byId.values()], pulled, pushed: toPush.length, newSince };
}
