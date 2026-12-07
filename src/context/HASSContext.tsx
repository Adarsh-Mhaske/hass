// =============================================
// HASS - SOS State Machine Context
// =============================================

import React, { createContext, useContext, useReducer, useEffect, useRef } from 'react';
import { SOSState, SOSContext, PendingOperation, LocationUpdate } from '../types';
import { locationService } from '../services/location';
import { notificationService } from '../services/notifications';
import { offlineQueue } from '../services/offlineQueue';
import { supabase } from '../services/supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';

const STORAGE_KEY = 'hass_sos_state';

// =============================================
// Reducer
// =============================================

type Action =
  | { type: 'START_COUNTDOWN' }
  | { type: 'CANCEL_COUNTDOWN' }
  | { type: 'TRIGGER_SOS'; eventId: string; location?: any }
  | { type: 'UPDATE_LOCATION'; location: any }
  | { type: 'ADD_NOTIFIED_CONTACT'; contactId: string }
  | { type: 'RESOLVE_SOS' }
  | { type: 'CANCEL_SOS' }
  | { type: 'LOAD_STATE'; state: SOSContext }
  | { type: 'ADD_PENDING_OP'; operation: PendingOperation }
  | { type: 'CLEAR_PENDING_OPS' }
  | { type: 'RESET' };

const initialState: SOSContext = {
  state: 'idle',
  contactsNotified: [],
  offlineQueue: [],
};

function sosReducer(state: SOSContext, action: Action): SOSContext {
  switch (action.type) {
    case 'START_COUNTDOWN':
      return { ...state, state: 'countdown' };

    case 'CANCEL_COUNTDOWN':
      return { ...state, state: 'idle' };

    case 'TRIGGER_SOS':
      return {
        ...state,
        state: 'active',
        eventId: action.eventId,
        startTime: new Date(),
        lastLocation: action.location,
        contactsNotified: [],
      };

    case 'UPDATE_LOCATION':
      return {
        ...state,
        lastLocation: action.location,
      };

    case 'ADD_NOTIFIED_CONTACT':
      return {
        ...state,
        contactsNotified: [...state.contactsNotified, action.contactId],
      };

    case 'RESOLVE_SOS':
      return {
        ...state,
        state: 'resolved',
        offlineQueue: state.offlineQueue.filter(
          (op) => op.type !== 'sos_start' && op.type !== 'location_update'
        ),
      };

    case 'CANCEL_SOS':
      return initialState;

    case 'LOAD_STATE':
      return action.state;

    case 'ADD_PENDING_OP':
      return {
        ...state,
        offlineQueue: [...state.offlineQueue, action.operation],
      };

    case 'CLEAR_PENDING_OPS':
      return {
        ...state,
        offlineQueue: [],
      };

    case 'RESET':
      return initialState;

    default:
      return state;
  }
}

// =============================================
// Context
// =============================================

interface HASSActions {
  startCountdown: () => void;
  cancelCountdown: () => void;
  triggerSOS: () => Promise<boolean>;
  cancelSOS: () => Promise<void>;
  resolveSOS: () => Promise<void>;
  updateLocation: (location: any) => void;
  isActive: () => boolean;
}

const HASSContext = createContext<{ state: SOSContext; actions: HASSActions } | null>(null);

export function HASSProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(sosReducer, initialState);
  const locationTrackingRef = useRef<any>(null);
  const cancellingRef = useRef(false);

  // Load persisted state on mount
  useEffect(() => {
    loadPersistedState();
    return () => {
      // Cleanup
      if (locationTrackingRef.current) {
        locationService.stopTracking(locationTrackingRef.current);
      }
    };
  }, []);

  // Persist state changes
  useEffect(() => {
    if (state.state === 'active') {
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(console.error);
    } else if (state.state === 'idle' || state.state === 'resolved') {
      AsyncStorage.removeItem(STORAGE_KEY).catch(console.error);
    }
  }, [state]);

  async function loadPersistedState() {
    try {
      const saved = await AsyncStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsedState = JSON.parse(saved) as SOSContext;
        // Re-hydrate Date fields that JSON.parse leaves as strings
        if (parsedState.startTime && typeof parsedState.startTime === 'string') {
          parsedState.startTime = new Date(parsedState.startTime);
        }
        if (parsedState.lastLocation && typeof (parsedState.lastLocation as any).timestamp === 'string') {
          (parsedState.lastLocation as any).timestamp = new Date((parsedState.lastLocation as any).timestamp);
        }
        if (parsedState.state === 'active') {
          dispatch({ type: 'LOAD_STATE', state: parsedState });
        }
      }
    } catch (error) {
      console.error('Failed to load persisted state:', error);
    }
  }

  // =============================================
  // Actions
  // =============================================

  const startCountdown = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    dispatch({ type: 'START_COUNTDOWN' });
  };

  const cancelCountdown = () => {
    dispatch({ type: 'CANCEL_COUNTDOWN' });
  };

  const triggerSOS = async (): Promise<boolean> => {
    try {
      // Get current location first
      const location = await locationService.getCurrentLocation();

      if (!location) {
        console.warn('No location available, triggering SOS with null location');
      }

      // Try to create SOS event in Supabase
      let eventId: string | null = null;
      let isOffline = false;

      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          // Resolve battery level outside the insert object literal so it can't throw inside the insert
          let batteryLevel: number | null = null;
          try { batteryLevel = await locationService.getBatteryLevel(); } catch {}
          // -1 from getBatteryLevel means unavailable; store as null
          if (batteryLevel !== null && batteryLevel < 0) batteryLevel = null;
          const { data, error } = await supabase
            .from('sos_events')
            .insert({
              user_id: user.id,
              status: 'active',
              triggered_at: new Date().toISOString(),
              latitude: location?.latitude,
              longitude: location?.longitude,
              accuracy: location?.accuracy,
              battery_level: batteryLevel,
              is_offline: false,
            })
            .select()
            .single();

          if (error) throw error;
          eventId = data.id;
        }
      } catch (error) {
        console.warn('Supabase unavailable, queuing SOS offline');
        isOffline = true;

        // Generate local event ID
        eventId = `local_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;

        // Queue for later sync
        await offlineQueue.add({
          type: 'sos_start',
          data: {
            sos_id: eventId,
            latitude: location?.latitude,
            longitude: location?.longitude,
            accuracy: location?.accuracy,
            timestamp: new Date().toISOString(),
          },
        });
      }

      if (!eventId) {
        return false;
      }

      // Update state
      dispatch({
        type: 'TRIGGER_SOS',
        eventId,
        location: location ? {
          latitude: location.latitude,
          longitude: location.longitude,
          accuracy: location.accuracy,
        } : undefined,
      });

      // Start live location tracking
      await startLiveLocationTracking(eventId, isOffline);

      // Notify trusted contacts
      await notifyTrustedContacts(eventId, location, isOffline);

      return true;
    } catch (error) {
      console.error('Failed to trigger SOS:', error);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return false;
    }
  };

  const cancelSOS = async () => {
    if (cancellingRef.current) return;
    if (!state.eventId) return;
    cancellingRef.current = true;

    try {
      // Try to update in Supabase
      try {
        const { error: updateErr } = await supabase
          .from('sos_events')
          .update({
            status: 'cancelled',
            resolved_at: new Date().toISOString(),
          })
          .eq('id', state.eventId);
        if (updateErr) throw updateErr;
      } catch (error) {
        // Queue offline
        await offlineQueue.add({
          type: 'sos_cancel',
          data: { sos_id: state.eventId },
        });
      }

      // Stop location tracking and realtime channel
      if (state.eventId) {
        await stopLiveTracking(state.eventId);
      }
      if (locationTrackingRef.current) {
        locationTrackingRef.current = null;
      }

      dispatch({ type: 'CANCEL_SOS' });
    } catch (error) {
      console.error('Failed to cancel SOS:', error);
    } finally {
      cancellingRef.current = false;
    }
  };

  const resolveSOS = async () => {
    if (cancellingRef.current) return;
    if (!state.eventId) return;
    cancellingRef.current = true;

    try {
      // Try to update in Supabase
      try {
        const { error: updateErr } = await supabase
          .from('sos_events')
          .update({
            status: 'resolved',
            resolved_at: new Date().toISOString(),
          })
          .eq('id', state.eventId);
        if (updateErr) throw updateErr;
      } catch (error) {
        // Queue offline
        await offlineQueue.add({
          type: 'sos_resolve',
          data: { sos_id: state.eventId },
        });
      }

      // Stop location tracking and realtime channel
      if (state.eventId) {
        await stopLiveTracking(state.eventId);
      }
      if (locationTrackingRef.current) {
        locationTrackingRef.current = null;
      }

      dispatch({ type: 'RESOLVE_SOS' });
    } catch (error) {
      console.error('Failed to resolve SOS:', error);
    } finally {
      cancellingRef.current = false;
    }
  };

  const updateLocation = (location: any) => {
    dispatch({ type: 'UPDATE_LOCATION', location });
  };

  const isActive = () => state.state === 'active';

  // =============================================
  // Internal Functions
  // =============================================

  // Reuse one channel per SOS event — must be in useRef so Maps persist across renders
  const activeChannels = useRef(new Map<string, any>()).current;
  const activeSubscriptions = useRef(new Map<string, any>()).current;

  async function startLiveLocationTracking(sosId: string, isOffline: boolean) {
    try {
      const taskName = 'hass-location-tracking';
      const subscription = await locationService.startTracking(
        taskName,
        async (location) => {
          // Update state
          updateLocation({
            latitude: location.latitude,
            longitude: location.longitude,
            accuracy: location.accuracy,
          });

          // Save to database — check error so silent failures get queued
          try {
            const { error: locErr } = await supabase.from('location_updates').insert({
              sos_id: sosId,
              latitude: location.latitude,
              longitude: location.longitude,
              accuracy: location.accuracy,
              timestamp: new Date().toISOString(),
              is_offline: isOffline,
            });
            if (locErr) throw locErr;
          } catch (error) {
            console.error('Location insert failed, queueing offline:', error);
            await offlineQueue.add({
              type: 'location_update',
              data: {
                sos_id: sosId,
                latitude: location.latitude,
                longitude: location.longitude,
                accuracy: location.accuracy,
                timestamp: new Date().toISOString(),
              },
            });
          }

          // Broadcast via realtime — reuse single channel
          if (!isOffline) {
            let channel = activeChannels.get(sosId);
            if (!channel) {
              channel = supabase.channel(`sos:${sosId}`);
              await new Promise<void>((resolve) => {
                let done = false;
                const finish = () => { if (!done) { done = true; clearTimeout(safety); resolve(); } };
                const safety = setTimeout(finish, 2000);
                channel!.subscribe((status: string) => {
                  if (status === 'SUBSCRIBED') finish();
                });
              });
              activeChannels.set(sosId, channel);
            }
            try {
              await channel.send({
                type: 'broadcast',
                event: 'location_update',
                payload: {
                  latitude: location.latitude,
                  longitude: location.longitude,
                  accuracy: location.accuracy,
                  timestamp: new Date().toISOString(),
                },
              });
            } catch (sendError) {
              console.error('Realtime broadcast failed:', sendError);
            }
          }
        }
      );
      if (subscription) {
        activeSubscriptions.set(sosId, subscription);
        locationTrackingRef.current = subscription;
      }
    } catch (error) {
      console.error('Failed to start live location tracking:', error);
    }
  }

  async function stopLiveTracking(sosId: string) {
    const sub = activeSubscriptions.get(sosId);
    if (sub) {
      try { await locationService.stopTracking(sub); } catch (e) { /* ignore */ }
      activeSubscriptions.delete(sosId);
    }
    const channel = activeChannels.get(sosId);
    if (channel) {
      try { await channel.unsubscribe(); } catch (e) { /* ignore */ }
      activeChannels.delete(sosId);
    }
  }

  async function notifyTrustedContacts(
    sosId: string,
    location: any,
    isOffline: boolean
  ) {
    const notifResults: Array<{ contactId: string; success: boolean; error?: string }> = [];
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: rawContacts, error: contactsError } = await supabase
        .from('contacts')
        .select('*')
        .eq('user_id', user.id);

      if (contactsError) {
        console.error('Failed to fetch contacts:', contactsError);
      }

      let contacts = rawContacts || [];

      // If no contacts are registered in table, fall back to user's saved parent_phone
      if (contacts.length === 0) {
        try {
          const { data: userProfile } = await supabase
            .from('users')
            .select('name, parent_phone')
            .eq('id', user.id)
            .maybeSingle();

          if (userProfile?.parent_phone) {
            contacts = [
              {
                id: 'parent_guardian',
                user_id: user.id,
                name: 'Parent / Guardian',
                phone: userProfile.parent_phone,
                type: 'primary',
                is_verified: true,
                has_hass_app: false,
              } as any,
            ];
          }
        } catch (pfErr) {
          console.warn('Parent phone fallback fetch error:', pfErr);
        }
      }

      if (!contacts || contacts.length === 0) {
        console.warn('No emergency contacts or parent phone found for user:', user.id);
        return;
      }

      // Get sender name for SMS body — use maybeSingle + try/catch to never break the notification path
      let senderName = 'Someone';
      try {
        const { data: profile } = await supabase
          .from('users')
          .select('name')
          .eq('id', user.id)
          .maybeSingle();
        senderName = profile?.name || 'Someone';
      } catch (e) {
        console.warn('Profile fetch failed, using default sender name', e);
      }

      for (const contact of contacts) {
        // Mark contact as notified
        dispatch({ type: 'ADD_NOTIFIED_CONTACT', contactId: contact.id });

        if (contact.has_hass_app && contact.hass_device_token) {
          // Send FCM to contact who has the HASS app installed
          await notificationService.sendFCMToContact(
            contact.hass_device_token,
            sosId,
            location,
            senderName
          );
        } else {
          // Send SMS via edge function — for contacts without HASS app
          // Use Fast2SMS for Indian numbers, Twilio for international
          const isIndian = contact.phone.startsWith('+91') ||
            (contact.phone.length === 10 && /^[6-9]/.test(contact.phone));
          const fnName = isIndian ? 'send-sms-fast2sms' : 'send-sms-twilio';

          try {
            // CRITICAL: forward the user's JWT so verifyAuth() accepts the request
            const { data: { session } } = await supabase.auth.getSession();
            const { data: invokeData, error: invokeErr } = await supabase.functions.invoke(fnName, {
              body: {
                sos_id: sosId,
                contact_id: contact.id,
                contact_phone: contact.phone,
                sender_name: senderName,
                location: location ? {
                  latitude: location.latitude,
                  longitude: location.longitude,
                  accuracy: location.accuracy,
                } : null,
                timestamp: new Date().toISOString(),
              },
              headers: session?.access_token
                ? { Authorization: `Bearer ${session.access_token}` }
                : undefined,
            });
            // Both transport error AND {success: false} body must be treated as failure
            if (invokeErr || !invokeData?.success) {
              const reason = invokeErr?.message || invokeData?.error || 'unknown';
              console.error(`SMS send failed for ${contact.phone}: ${reason}`);
              notifResults.push({ contactId: contact.id, success: false, error: reason });
            } else {
              notifResults.push({ contactId: contact.id, success: true });
            }
          } catch (smsErr: any) {
            console.error(`SMS send error for ${contact.phone}:`, smsErr);
            notifResults.push({ contactId: contact.id, success: false, error: smsErr?.message || 'exception' });
          }
        }
      }
    } catch (error) {
      console.error('Failed to notify contacts:', error);
    }
  }

  return (
    <HASSContext.Provider
      value={{
        state,
        actions: {
          startCountdown,
          cancelCountdown,
          triggerSOS,
          cancelSOS,
          resolveSOS,
          updateLocation,
          isActive,
        },
      }}
    >
      {children}
    </HASSContext.Provider>
  );
}

export function useHASS() {
  const context = useContext(HASSContext);
  if (!context) {
    throw new Error('useHASS must be used within HASSProvider');
  }
  return context;
}
