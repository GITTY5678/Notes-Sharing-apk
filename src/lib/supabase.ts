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

const SUPABASE_URL = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').trim();
const SUPABASE_ANON_KEY = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '').trim();

function isValidHttpUrl(url: string): boolean {
  return (
    (url.startsWith('https://') || url.startsWith('http://')) &&
    !url.includes('your-project-id')
  );
}

export const isSupabaseConfigured: boolean =
  isValidHttpUrl(SUPABASE_URL) &&
  SUPABASE_ANON_KEY.length > 20 &&
  !SUPABASE_ANON_KEY.includes('your-publishable-or-anon-key');

/**
 * Hardware-backed Android Keystore AES-256-GCM storage adapter for Supabase Auth sessions.
 * Splits large tokens transparently if needed and safely handles decryption errors.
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
