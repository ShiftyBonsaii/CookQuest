// Photos you take or pick are first saved inside the recipe as a data: URI, so
// they work offline and without an account. When you're signed in, sync moves
// them to Supabase Storage (bucket "photos") and keeps only a short link. That
// keeps synced data small and stops photos filling the PC browser's storage.

import * as Crypto from 'expo-crypto';
import type { SupabaseClient } from '@supabase/supabase-js';

const BUCKET = 'photos';
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const n =
      (B64.indexOf(clean[i]) << 18) |
      (B64.indexOf(clean[i + 1]) << 12) |
      ((B64.indexOf(clean[i + 2] ?? 'A') & 63) << 6) |
      (B64.indexOf(clean[i + 3] ?? 'A') & 63);
    out[o++] = (n >> 16) & 255;
    if (i + 2 < clean.length && o < out.length) out[o++] = (n >> 8) & 255;
    if (i + 3 < clean.length && o < out.length) out[o++] = n & 255;
  }
  return out.subarray(0, o);
}

export function isLocalPhoto(url: string | null | undefined): url is string {
  return !!url && url.startsWith('data:image/');
}

/** Uploads one data: URI photo and returns its public link. Same photo, same link. */
export async function uploadPhoto(sb: SupabaseClient, userId: string, dataUri: string): Promise<string> {
  const m = /^data:(image\/[a-z+]+);base64,(.*)$/s.exec(dataUri);
  if (!m) throw new Error('not a photo');
  const [, mime, b64] = m;
  const hash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, b64);
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  const path = `${userId}/${hash.slice(0, 32)}.${ext}`;
  const { error } = await sb.storage.from(BUCKET).upload(path, base64ToBytes(b64), {
    contentType: mime,
    upsert: true,
    cacheControl: '31536000',
  });
  if (error) throw new Error(error.message);
  return sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

/**
 * Moves the local photos of these items to the cloud. Returns only the items
 * that changed (with the link instead of the photo), ready to save and sync.
 * A photo that fails to upload simply stays local and is tried again next sync.
 */
export async function movePhotosToCloud<T extends { id: string; updatedAt: number; imageUrl?: string | null; deleted?: boolean }>(
  sb: SupabaseClient,
  userId: string,
  items: T[],
  done: Map<string, string>,
): Promise<{ changed: T[]; error: string | null }> {
  const changed: T[] = [];
  let error: string | null = null;
  for (const it of items) {
    if (it.deleted || !isLocalPhoto(it.imageUrl)) continue;
    try {
      let url = done.get(it.imageUrl);
      if (!url) {
        url = await uploadPhoto(sb, userId, it.imageUrl);
        done.set(it.imageUrl, url);
      }
      changed.push({ ...it, imageUrl: url, updatedAt: Math.max(Date.now(), it.updatedAt + 1) });
    } catch (e) {
      // Probably offline or the bucket isn't set up yet: stop and try next time.
      error = e instanceof Error ? e.message : String(e);
      break;
    }
  }
  return { changed, error };
}
