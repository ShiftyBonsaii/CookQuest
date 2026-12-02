// Which Supabase project the app syncs with. Nothing is written here on purpose,
// so a copy of this code never points at someone else's database.
//
// The values come from the build instead:
// - Android APK: the SUPABASE_URL and SUPABASE_KEY secrets of the GitHub repo.
// - Web (Netlify): the EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_KEY
//   environment variables of the site.
// - Your own computer: the same two EXPO_PUBLIC_ lines in a .env.local file.
//
// Both values are public by design (the "publishable" key is meant to ship inside
// apps); your data is protected by sign-in and row-level security. When a build
// has no values, the app asks for a project address and key on the Account screen.
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
export const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY || '';
export const BUILT_IN_SUPABASE = !!(SUPABASE_URL && SUPABASE_KEY);
