// =============================================
// HASS - Permission Service (Foreground, Background, Notifications)
// =============================================

import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface PermissionStatusSummary {
  locationForeground: boolean;
  locationBackground: boolean;
  notifications: boolean;
  allGranted: boolean;
}

const PERMISSION_PROMPTED_KEY = 'hass_permissions_prompted';

export async function checkAllPermissions(): Promise<PermissionStatusSummary> {
  try {
    const { status: fgStatus } = await Location.getForegroundPermissionsAsync();
    const locationForeground = fgStatus === 'granted';

    let locationBackground = false;
    if (Platform.OS === 'android') {
      const { status: bgStatus } = await Location.getBackgroundPermissionsAsync();
      locationBackground = bgStatus === 'granted';
    } else {
      locationBackground = locationForeground;
    }

    const { status: notifStatus } = await Notifications.getPermissionsAsync();
    const notifications = notifStatus === 'granted';

    return {
      locationForeground,
      locationBackground,
      notifications,
      allGranted: locationForeground && notifications,
    };
  } catch (error) {
    console.error('Error checking permissions:', error);
    return {
      locationForeground: false,
      locationBackground: false,
      notifications: false,
      allGranted: false,
    };
  }
}

export async function requestAllPermissions(): Promise<PermissionStatusSummary> {
  try {
    // 1. Request Foreground Location (Snapchat/Instagram style)
    const { status: fgStatus } = await Location.requestForegroundPermissionsAsync();
    const locationForeground = fgStatus === 'granted';

    // 2. Request Background Location (Android)
    let locationBackground = false;
    if (locationForeground && Platform.OS === 'android') {
      try {
        const { status: bgStatus } = await Location.requestBackgroundPermissionsAsync();
        locationBackground = bgStatus === 'granted';
      } catch (bgErr) {
        console.warn('Background location request warning:', bgErr);
      }
    } else {
      locationBackground = locationForeground;
    }

    // 3. Request Push Notifications
    let notifications = false;
    try {
      const { status: notifStatus } = await Notifications.requestPermissionsAsync();
      notifications = notifStatus === 'granted';
    } catch (notifErr) {
      console.warn('Notification permission request warning:', notifErr);
    }

    await AsyncStorage.setItem(PERMISSION_PROMPTED_KEY, 'true');

    return {
      locationForeground,
      locationBackground,
      notifications,
      allGranted: locationForeground && notifications,
    };
  } catch (error) {
    console.error('Error requesting all permissions:', error);
    return {
      locationForeground: false,
      locationBackground: false,
      notifications: false,
      allGranted: false,
    };
  }
}

export async function openDeviceSettings() {
  try {
    await Linking.openSettings();
  } catch (err) {
    console.error('Failed to open device settings:', err);
  }
}

export const permissionService = {
  checkAllPermissions,
  requestAllPermissions,
  openDeviceSettings,
};
