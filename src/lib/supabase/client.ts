// Provides crypto.getRandomValues on native. Must load before anything uses it.
import 'react-native-get-random-values';

import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import type { Database } from './database.types';
import { encryptedSessionStorage } from './encrypted-session-storage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error(
    'Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY. ' +
      'Copy .env.example to .env and fill in the public values of the Supabase project.',
  );
}

/**
 * The only Supabase client in the app. Import it from repositories, never from
 * screens or components. It carries the publishable key only: every permission is
 * decided by Row Level Security and database functions, not by this code.
 */
export const supabase = createClient<Database>(supabaseUrl, supabasePublishableKey, {
  auth: {
    // The web target is a development aid and uses the browser's own storage.
    ...(Platform.OS === 'web' ? {} : { storage: encryptedSessionStorage }),
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  db: {
    // Whether to ask again is decided in one place, the query cache
    // (`src/lib/query/query-client.ts`). With both retrying, someone without a
    // connection waited 24 seconds to be told so.
    retry: false,
  },
});

// Tokens are refreshed only while the app is in the foreground.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      void supabase.auth.startAutoRefresh();
    } else {
      void supabase.auth.stopAutoRefresh();
    }
  });
}
