// =============================================
// HASS - Notifications Service (FCM) - Production-Ready
// =============================================

import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform, Alert } from 'react-native';
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import { supabase } from './supabase';
import { LocationData } from './location';

// Configure notification handling
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// Get project ID from Expo Constants with validation
const getProjectId = (): string | null => {
  const projectId = Constants.expoConfig?.extra?.eas?.projectId
    || Constants.easConfig?.projectId
    || process.env.EXPO_PUBLIC_PROJECT_ID;

  if (!projectId || projectId === 'YOUR_EXPO_PROJECT_ID') {
    console.error('EXPO_PROJECT_ID not configured');
    return null;
  }
  return projectId;
};

// =============================================
// FCM Token Management
// =============================================

export async function registerForPushNotifications(): Promise<string | null> {
  try {
    if (!Device.isDevice) {
      console.warn('Push notifications only work on physical devices');
      return null;
    }

    // Check if running in Expo Go (which has limitations on FCM)
    if (Constants.appOwnership === 'expo') {
      console.warn('Running in Expo Go - push notifications require a development build or production build');
    }

    // Check existing permission
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      Alert.alert(
        'Notification Permission Required',
        'HASS needs notification access to send you emergency alerts. Please enable notifications in settings.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: async () => {
            try {
              await Linking.openSettings();
            } catch (err) {
              console.error('Failed to open settings:', err);
            }
          }}
        ]
      );
      return null;
    }

    // Configure Android notification channel
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('hass_emergency', {
        name: 'Emergency Alerts',
        description: 'Critical SOS notifications',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 500, 250, 500, 250, 500, 250, 500],
        lightColor: '#EC4899',
        sound: 'alert.wav',
        enableVibrate: true,
        showBadge: true,
      });
    }

    // Get FCM token
    const projectId = getProjectId();
    if (!projectId) {
      console.error('Cannot get push token without project ID');
      return null;
    }

    const token = await Notifications.getExpoPushTokenAsync({
      projectId,
    });

    if (!token?.data) {
      console.error('Failed to get push token');
      return null;
    }

    return token.data;
  } catch (error) {
    console.error('Failed to register for push notifications:', error);
    return null;
  }
}

export async function saveFCMToken(token: string): Promise<boolean> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      console.error('No authenticated user');
      return false;
    }

    // Validate token format
    if (!token || token.length < 10) {
      console.error('Invalid FCM token format');
      return false;
    }

    // Deactivate previous tokens for this user first
    await supabase
      .from('device_tokens')
      .update({ is_active: false })
      .eq('user_id', user.id);

    // Insert new active token
    const { error } = await supabase
      .from('device_tokens')
      .insert({
        user_id: user.id,
        fcm_token: token,
        device_type: Platform.OS,
        is_active: true,
      });

    if (error) {
      // If unique constraint violation, token already exists — reactivate it
      if (error.code === '23505') {
        const { error: updateErr } = await supabase
          .from('device_tokens')
          .update({ is_active: true, updated_at: new Date().toISOString() })
          .eq('user_id', user.id)
          .eq('fcm_token', token);
        if (updateErr) {
          console.error('Failed to reactivate FCM token:', updateErr);
          return false;
        }
        console.log('FCM token reactivated');
        return true;
      }
      console.error('Failed to save FCM token:', error);
      return false;
    }

    console.log('FCM token saved successfully');
    return true;
  } catch (error) {
    console.error('Failed to save FCM token:', error);
    return false;
  }
}

export async function removeFCMToken(token: string): Promise<boolean> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return false;

    const { error } = await supabase
      .from('device_tokens')
      .update({ is_active: false })
      .eq('user_id', user.id)
      .eq('fcm_token', token);

    if (error) {
      console.error('Failed to remove FCM token:', error);
      return false;
    }

    return true;
  } catch (error) {
    console.error('Failed to remove FCM token:', error);
    return false;
  }
}

// =============================================
// Send FCM to Contact (via Supabase Edge Function)
// =============================================

export async function sendFCMToContact(
  contactToken: string,
  sosId: string,
  location: LocationData | null,
  senderName: string
): Promise<boolean> {
  try {
    if (!contactToken || !sosId || !senderName) {
      console.error('Missing required parameters for FCM send');
      return false;
    }

    // This calls the Supabase Edge Function — MUST forward JWT for verifyAuth()
    const { data: { session } } = await supabase.auth.getSession();
    const { data, error } = await supabase.functions.invoke('send-fcm-push', {
      body: {
        token: contactToken,
        sosId,
        location: location
          ? {
              latitude: location.latitude,
              longitude: location.longitude,
              accuracy: location.accuracy,
            }
          : null,
        senderName,
        timestamp: new Date().toISOString(),
      },
      headers: session?.access_token
        ? { Authorization: `Bearer ${session.access_token}` }
        : undefined,
    });

    if (error || !data?.success) {
      console.error('FCM send error:', error || data?.error);
      return false;
    }

    return true;
  } catch (error) {
    console.error('FCM send error:', error);
    return false;
  }
}

// Backward compatibility alias
export const sendFCMToParent = sendFCMToContact;

// =============================================
// Local Notifications
// =============================================

export async function scheduleSOSNotification(
  title: string,
  body: string,
  seconds: number = 5,
  data?: Record<string, any>
): Promise<string> {
  try {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
        priority: Notifications.AndroidNotificationPriority.MAX,
        data: { type: 'sos', ...(data || {}) },
        ...(Platform.OS === 'android' && {
          channelId: 'hass_emergency',
        }),
      },
      trigger: { seconds },
    });
    return id;
  } catch (error) {
    console.error('Failed to schedule notification:', error);
    throw error;
  }
}

export async function scheduleCheckInWatchdog(totalSeconds: number): Promise<{ warningId?: string; expiredId?: string }> {
  try {
    const warningLeadTime = totalSeconds > 120 ? 120 : Math.max(10, Math.floor(totalSeconds / 3));
    const warningTriggerSeconds = Math.max(5, totalSeconds - warningLeadTime);

    const warningId = await Notifications.scheduleNotificationAsync({
      content: {
        title: '⏰ HASS Safety Check-In Reminder',
        body: 'Are you safe? Check in now, or emergency SOS will automatically alert your contacts!',
        sound: true,
        priority: Notifications.AndroidNotificationPriority.HIGH,
        data: { type: 'checkin_warning' },
        ...(Platform.OS === 'android' && {
          channelId: 'hass_emergency',
        }),
      },
      trigger: { seconds: warningTriggerSeconds },
    });

    const expiredId = await Notifications.scheduleNotificationAsync({
      content: {
        title: '🚨 SAFETY CHECK-IN EXPIRED! (UNSAFE CONDITION)',
        body: 'You did not check in. Emergency alert and your live GPS location are being sent to your guardians!',
        sound: true,
        priority: Notifications.AndroidNotificationPriority.MAX,
        data: { type: 'checkin_expired' },
        ...(Platform.OS === 'android' && {
          channelId: 'hass_emergency',
        }),
      },
      trigger: { seconds: totalSeconds },
    });

    return { warningId, expiredId };
  } catch (err) {
    console.error('Failed to schedule check-in watchdog notification:', err);
    return {};
  }
}

export async function sendImmediateHazardAlert(title: string, body: string, data?: Record<string, any>): Promise<string | null> {
  try {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: `⚠️ NEARBY DANGER: ${title}`,
        body: `${body}. Tap to view safe detour on Radar.`,
        sound: true,
        priority: Notifications.AndroidNotificationPriority.MAX,
        data: { type: 'nearby_hazard', ...(data || {}) },
        ...(Platform.OS === 'android' && {
          channelId: 'hass_emergency',
        }),
      },
      trigger: null,
    });
    return id;
  } catch (err) {
    console.error('Failed to send immediate hazard alert:', err);
    return null;
  }
}

export async function sendEscalationNotification(title: string, body: string): Promise<string | null> {
  try {
    if (Platform.OS === 'android') {
      try {
        await Notifications.setNotificationChannelAsync('hass_emergency', {
          name: 'Emergency Alerts',
          description: 'Critical SOS & Escalation notifications',
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 500, 250, 500, 250, 500],
          lightColor: '#EC4899',
          enableVibrate: true,
          showBadge: true,
        });
      } catch (channelErr) {
        // Channel setup error fallback
      }
    }

    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
        priority: Notifications.AndroidNotificationPriority.MAX,
        data: { type: 'escalation' },
        ...(Platform.OS === 'android' && {
          channelId: 'hass_emergency',
        }),
      },
      trigger: null,
    });
    return id;
  } catch (err) {
    console.warn('Failed to send escalation notification:', err);
    return null;
  }
}

export async function cancelAllNotifications(): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch (error) {
    console.error('Failed to cancel notifications:', error);
  }
}

export async function getBadgeCount(): Promise<number> {
  try {
    return await Notifications.getBadgeCountAsync();
  } catch (error) {
    console.error('Failed to get badge count:', error);
    return 0;
  }
}

export async function setBadgeCount(count: number): Promise<void> {
  try {
    await Notifications.setBadgeCountAsync(count);
  } catch (error) {
    console.error('Failed to set badge count:', error);
  }
}

// =============================================
// Notification Listeners
// =============================================

export function setupNotificationListeners(
  onSOSReceived: (sosId: string, location: any) => void
) {
  // Foreground notification
  const foregroundSubscription = Notifications.addNotificationReceivedListener(
    (notification) => {
      console.log('Foreground notification received:', notification);
      const data = notification.request.content.data as any;
      if (data?.type === 'sos' && data?.sosId) {
        // Parse location if it was JSON-stringified
        let location = data.location;
        if (typeof location === 'string') {
          try {
            location = JSON.parse(location);
          } catch {
            location = null;
          }
        }
        onSOSReceived(data.sosId, location);
      }
    }
  );

  // Notification response (tap)
  const responseSubscription = Notifications.addNotificationResponseReceivedListener(
    (response) => {
      const data = response.notification.request.content.data as any;
      if (data?.type === 'sos' && data?.sosId) {
        // Parse location if it was JSON-stringified
        let location = data.location;
        if (typeof location === 'string') {
          try {
            location = JSON.parse(location);
          } catch {
            location = null;
          }
        }
        onSOSReceived(data.sosId, location);
      }
    }
  );

  return () => {
    foregroundSubscription.remove();
    responseSubscription.remove();
  };
}

export const notificationService = {
  registerForPushNotifications,
  saveFCMToken,
  removeFCMToken,
  sendFCMToContact,
  sendFCMToParent, // backward compat
  scheduleSOSNotification,
  scheduleCheckInWatchdog,
  sendImmediateHazardAlert,
  sendEscalationNotification,
  cancelAllNotifications,
  getBadgeCount,
  setBadgeCount,
  setupNotificationListeners,
};
