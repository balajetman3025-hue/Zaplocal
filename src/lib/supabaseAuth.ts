import { createClient } from '@supabase/supabase-js';
import { apiRequest } from './api.ts';
import type { Driver, Shop, User } from '../types.ts';

const SUPABASE_URL = (
  import.meta.env.VITE_SUPABASE_URL || 'https://ggryvhtcgdfwiwztdkpa.supabase.co'
).trim();

const SUPABASE_KEY = (
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_WMCLvsijT2aakkv3TP9vsQ_xUWYAPxV'
).trim();

export const supabaseAuth = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export async function signInWithGoogle(redirectTo?: string): Promise<void> {
  // Check if Google OAuth is enabled before redirecting so users never land on a raw Supabase JSON error page
  try {
    const settingsRes = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: SUPABASE_KEY },
    });
    if (settingsRes.ok) {
      const settings = (await settingsRes.json()) as { external?: { google?: boolean } };
      if (settings.external && settings.external.google === false) {
        throw new Error(
          'Google Sign-In is not enabled yet in Supabase. Enable Google under Supabase Dashboard → Authentication → Providers → Google, or use Email Code / Password below.'
        );
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('Google Sign-In is not enabled')) {
      throw err;
    }
  }

  const { error } = await supabaseAuth.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: redirectTo || (typeof window !== 'undefined' ? window.location.origin : undefined),
      queryParams: {
        prompt: 'select_account',
      },
    },
  });
  if (error) {
    if (error.message.toLowerCase().includes('provider') || error.message.toLowerCase().includes('not enabled')) {
      throw new Error(
        'Google Sign-In is not enabled yet in Supabase. Enable Google under Supabase Dashboard → Authentication → Providers → Google.'
      );
    }
    throw error;
  }
}

export async function requestEmailOtp(email: string): Promise<void> {
  const { error } = await supabaseAuth.auth.signInWithOtp({
    email: email.trim().toLowerCase(),
    options: {
      emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
    },
  });
  if (error) {
    throw error;
  }
}

export async function verifyEmailOtp(email: string, token: string): Promise<string> {
  const { data, error } = await supabaseAuth.auth.verifyOtp({
    email: email.trim().toLowerCase(),
    token: token.trim(),
    type: 'email',
  });
  if (error) {
    throw error;
  }
  const accessToken = data.session?.access_token;
  if (!accessToken) {
    throw new Error('Verification succeeded, but no session token was returned.');
  }
  return accessToken;
}

export async function exchangeSupabaseToken(
  accessToken: string,
  role: 'customer' | 'shop_owner' = 'customer'
): Promise<{ token: string; user: User; shop: Shop | null; driver: Driver | null }> {
  return apiRequest('/auth/supabase', {
    method: 'POST',
    body: JSON.stringify({ access_token: accessToken, role }),
  });
}

export async function signOutSupabase(): Promise<void> {
  try {
    await supabaseAuth.auth.signOut();
  } catch {
    // Ignore sign-out errors
  }
}
