import 'react-native-url-polyfill/auto';
import { AppState, AppStateStatus } from 'react-native';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { NoteNestNative } from '../native/NoteNestNative';
import { Database } from '../types/database.types';

declare const process: {
  env: {
    EXPO_PUBLIC_SUPABASE_URL?: string;
    EXPO_PUBLIC_SUPABASE_ANON_KEY?: string;
  };
};

declare const __DEV__: boolean;

/**
 * Normalizes a Supabase project URL to its clean base origin (no trailing slashes
 * and no extra path segments such as /rest/v1, /auth/v1, or /storage/v1).
 */
export function normalizeSupabaseUrl(raw: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    // Fallback regex strip for any trailing slashes or known Supabase API paths
    return trimmed
      .replace(/\/+(rest|auth|storage|realtime|functions)\/v\d+\/?.*$/i, '')
      .replace(/\/+$/, '');
  }
}

const RAW_SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const SUPABASE_URL = normalizeSupabaseUrl(RAW_SUPABASE_URL);
const SUPABASE_ANON_KEY = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '').trim();

function isValidHttpUrl(url: string): boolean {
  return (
    (url.startsWith('https://') || url.startsWith('http://')) &&
    !url.includes('your-project-id') &&
    !url.includes('placeholder.supabase.co')
  );
}

export const isSupabaseConfigured: boolean =
  isValidHttpUrl(SUPABASE_URL) &&
  SUPABASE_ANON_KEY.length > 20 &&
  !SUPABASE_ANON_KEY.includes('your-publishable-or-anon-key');

export function assertSupabaseConfigured(): void {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Supabase is not properly configured. Check EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env and rebuild the app.'
    );
  }
}

/**
 * Hardware-backed Android Keystore AES-256-GCM storage adapter for Supabase Auth sessions.
 */
const SecureKeystoreStorageAdapter = {
  async getItem(key: string): Promise<string | null> {
    try {
      return await NoteNestNative.secureGet(`sb_${key}`);
    } catch {
      return null;
    }
  },
  async setItem(key: string, value: string): Promise<void> {
    try {
      await NoteNestNative.secureSet(`sb_${key}`, value);
    } catch {
      // ignore storage write failures in restricted environments
    }
  },
  async removeItem(key: string): Promise<void> {
    try {
      await NoteNestNative.secureDelete(`sb_${key}`);
    } catch {
      // ignore
    }
  },
};

let clientInstance: SupabaseClient<Database> | null = null;

export function getSupabaseClient(): SupabaseClient<Database> {
  if (!clientInstance) {
    const url = isSupabaseConfigured ? SUPABASE_URL : 'https://placeholder.supabase.co';
    const key = isSupabaseConfigured ? SUPABASE_ANON_KEY : 'placeholder-anon-key-not-configured';

    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.log('[NoteNest Supabase] Initialized client', {
        configured: isSupabaseConfigured,
        baseUrl: url,
      });
    }

    clientInstance = createClient<Database>(url, key, {
      auth: {
        storage: SecureKeystoreStorageAdapter,
        autoRefreshToken: isSupabaseConfigured,
        persistSession: true,
        detectSessionInUrl: false,
      },
    });
  }
  return clientInstance;
}

export const supabase = getSupabaseClient();

// Automatically start/stop Supabase token refresh as the app foregrounds/backgrounds
let appStateListenerRegistered = false;
export function registerSupabaseAutoRefresh(): void {
  if (appStateListenerRegistered || !isSupabaseConfigured) return;
  appStateListenerRegistered = true;

  AppState.addEventListener('change', (state: AppStateStatus) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}

export function getSupabaseConfigStatus(): {
  configured: boolean;
  url: string;
} {
  return {
    configured: isSupabaseConfigured,
    url: isSupabaseConfigured ? SUPABASE_URL : '',
  };
}
