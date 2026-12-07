// =============================================
// HASS - User Safety Profile & ICE Service
// Persists Profile, Parent Phone, Address, Blood Group & Photo
// Auto-syncs name, email & avatar directly from Google OAuth
// =============================================

import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';

export interface UserSafetyProfile {
  name: string;
  phone: string;
  parentPhone: string;
  email: string;
  bloodGroup: string;
  address: string;
  photoUri: string | null;
}

const STORAGE_KEY = 'hass_safety_profile';

const DEFAULT_PROFILE: UserSafetyProfile = {
  name: 'User',
  phone: '',
  parentPhone: '',
  email: '',
  bloodGroup: 'O+ POSITIVE',
  address: '',
  photoUri: null,
};

export const profileService = {
  /**
   * Syncs user profile directly from authenticated user (including Google OAuth metadata).
   * Ensures Google full_name, email, and avatar_url populate profile immediately.
   */
  async syncProfileFromAuthUser(user: any): Promise<UserSafetyProfile> {
    if (!user) return DEFAULT_PROFILE;

    try {
      const userKey = `${STORAGE_KEY}_${user.id}`;
      const cachedRaw = (await AsyncStorage.getItem(userKey)) || (await AsyncStorage.getItem(STORAGE_KEY));
      let currentCached: Partial<UserSafetyProfile> = {};
      if (cachedRaw) {
        try {
          currentCached = JSON.parse(cachedRaw);
        } catch (_) {}
      }

      // Extract Google OAuth metadata
      const googleName =
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        (user.email ? user.email.split('@')[0] : '') ||
        '';
      const googlePhoto =
        user.user_metadata?.avatar_url ||
        user.user_metadata?.picture ||
        null;
      const userEmail = user.email || user.user_metadata?.email || '';
      const userPhone = user.phone || user.user_metadata?.phone || '';

      // Fetch cloud database row from public.users
      let dbData: any = null;
      try {
        const { data, error } = await supabase
          .from('users')
          .select('id, name, phone, email, parent_phone, address, blood_group, photo_url')
          .eq('id', user.id)
          .maybeSingle();
        if (!error && data) {
          dbData = data;
        }
      } catch (dbErr) {
        console.warn('DB profile fetch error:', dbErr);
      }

      // Resolve best Name (prefer real Google name over default fallbacks like 'Adarsh' or 'User')
      let resolvedName = dbData?.name || currentCached?.name || '';
      if (!resolvedName || resolvedName === 'Adarsh' || resolvedName === 'User') {
        resolvedName = googleName || resolvedName || 'User';
      }

      // Resolve best Photo (Google picture or uploaded photo)
      const resolvedPhoto =
        currentCached?.photoUri ||
        dbData?.photo_url ||
        googlePhoto ||
        null;

      // Resolve other fields
      const resolvedEmail = userEmail || dbData?.email || currentCached?.email || '';
      const resolvedPhone = dbData?.phone || currentCached?.phone || userPhone || '';
      const resolvedParentPhone = dbData?.parent_phone || currentCached?.parentPhone || '';
      const resolvedAddress = dbData?.address || currentCached?.address || '';
      const resolvedBloodGroup = dbData?.blood_group || currentCached?.bloodGroup || 'O+ POSITIVE';

      const merged: UserSafetyProfile = {
        name: resolvedName,
        phone: resolvedPhone,
        parentPhone: resolvedParentPhone,
        email: resolvedEmail,
        address: resolvedAddress,
        bloodGroup: resolvedBloodGroup,
        photoUri: resolvedPhoto,
      };

      // Save locally to both user-scoped key and primary key
      await AsyncStorage.setItem(userKey, JSON.stringify(merged));
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(merged));

      // Sync back to Supabase public.users if needed
      try {
        await supabase.from('users').upsert({
          id: user.id,
          name: merged.name,
          email: merged.email || null,
          phone: merged.phone || null,
          parent_phone: merged.parentPhone || null,
          address: merged.address || null,
          blood_group: merged.bloodGroup || null,
          photo_url: merged.photoUri || null,
        }, { onConflict: 'id' });
      } catch (upsertErr) {
        console.warn('User profile sync to cloud note:', upsertErr);
      }

      return merged;
    } catch (e) {
      console.warn('Error in syncProfileFromAuthUser:', e);
      return DEFAULT_PROFILE;
    }
  },

  /**
   * Retrieves profile, automatically checking Supabase auth & user metadata
   */
  async getProfile(): Promise<UserSafetyProfile> {
    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (user) {
        // Automatically sync and return profile matching current authenticated user
        return await this.syncProfileFromAuthUser(user);
      }

      // Fallback to locally cached profile if offline
      const cached = await AsyncStorage.getItem(STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        // Clean out legacy hardcoded 'Adarsh' if present without matching user
        if (parsed.name === 'Adarsh' && parsed.email === 'adarsh@hass.local') {
          return DEFAULT_PROFILE;
        }
        return { ...DEFAULT_PROFILE, ...parsed };
      }
    } catch (err) {
      console.warn('Profile fetch error, using fallback:', err);
    }
    return DEFAULT_PROFILE;
  },

  /**
   * Saves updated profile to local cache and Supabase cloud
   */
  async saveProfile(profile: Partial<UserSafetyProfile>): Promise<UserSafetyProfile> {
    const current = await this.getProfile();
    const updated: UserSafetyProfile = { ...current, ...profile };

    // 1. Save locally to AsyncStorage
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

    // 2. Sync to Supabase user table & contacts table if authenticated
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const userKey = `${STORAGE_KEY}_${user.id}`;
        await AsyncStorage.setItem(userKey, JSON.stringify(updated));

        await supabase
          .from('users')
          .upsert({
            id: user.id,
            name: updated.name,
            phone: updated.phone || null,
            email: updated.email || null,
            parent_phone: updated.parentPhone || null,
            address: updated.address || null,
            blood_group: updated.bloodGroup || null,
            photo_url: updated.photoUri || null,
          }, { onConflict: 'id' });

        // Also add or update parent in contacts table so backend alerts reach them
        if (updated.parentPhone) {
          await supabase
            .from('contacts')
            .upsert({
              user_id: user.id,
              name: 'Parent (Guardian)',
              phone: updated.parentPhone,
              type: 'family',
              is_primary: true,
              is_verified: true,
            }, { onConflict: 'user_id,phone' });
        }
      }
    } catch (dbErr) {
      console.warn('Profile sync to cloud note:', dbErr);
    }

    return updated;
  },

  /**
   * Clears cached profile on user logout
   */
  async clearCachedProfile(): Promise<void> {
    try {
      await AsyncStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      console.warn('Failed to clear cached profile:', e);
    }
  },
};
