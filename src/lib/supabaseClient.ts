import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * پیکربندی تک‌نمونه (Singleton) کلاینت عمومی Supabase برای فرانت‌اند NOKAM.
 * فقط از کلیدهای عمومی VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY استفاده می‌کند؛
 * کلید service_role هرگز نباید در کد سمت کلاینت یا متغیرهای VITE_* قرار گیرد.
 */

const rawSupabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
const rawSupabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

function isValidSupabaseUrl(value: string): boolean {
  if (!value || value.includes('YOUR_PROJECT_REF')) {
    return false;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isValidSupabaseAnonKey(value: string): boolean {
  return Boolean(value && !value.includes('YOUR_SUPABASE_ANON_KEY'));
}

export const isSupabaseConfigured =
  isValidSupabaseUrl(rawSupabaseUrl) && isValidSupabaseAnonKey(rawSupabaseAnonKey);

export const supabaseConfigError = isSupabaseConfigured
  ? null
  : 'Authentication is not configured yet. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your environment.';

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(rawSupabaseUrl, rawSupabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    })
  : null;
