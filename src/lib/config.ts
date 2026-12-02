// Your own Supabase project. Both values are public by design (they're the
// "anon / publishable" key, meant to ship inside apps); your data is protected
// by your login and the database's row-level security, not by hiding these.
// With them filled in, every device and every update can sync straight away.
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
export const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY || '';
export const BUILT_IN_SUPABASE = !!(SUPABASE_URL && SUPABASE_KEY);
