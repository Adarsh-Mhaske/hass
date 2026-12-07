// =============================================
// HASS - Supabase Client Configuration
// =============================================

import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Environment variables with production fallbacks
const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  'https://dzhpsqwiwohztmurxqxb.supabase.co';

const SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImR6aHBzcXdpd29oenRtdXJ4cXhiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc5OTgwNDAsImV4cCI6MjEwMzU3NDA0MH0._4cbbbtLuqu2EQcEJpudRhHKGfLrKqJ7Tqe_ggfZQnc';

// Create Supabase client with AsyncStorage for React Native
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
});

export default supabase;
