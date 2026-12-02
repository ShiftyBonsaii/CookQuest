import { getShareExtensionKey } from 'expo-share-intent';

// Shared text/links arrive as a special deep link. Send them to the home
// screen; the ShareHandler in _layout then opens "Add a recipe" with it.
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    if (path.includes(`dataUrl=${getShareExtensionKey()}`)) return '/';
    return path;
  } catch {
    return '/';
  }
}
