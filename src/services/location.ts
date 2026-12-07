// =============================================
// HASS - Real GPS Location Service
// =============================================

import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform, Alert } from 'react-native';

const LOCATION_TASK_NAME = 'hass-background-location';

export interface LocationData {
  latitude: number;
  longitude: number;
  accuracy: number;
  altitude?: number;
  heading?: number;
  speed?: number;
  timestamp: number;
}

// =============================================
// Permission Handling
// =============================================

export async function requestLocationPermissions(): Promise<boolean> {
  try {
    // Foreground permission
    const { status: foregroundStatus } = await Location.requestForegroundPermissionsAsync();

    if (foregroundStatus !== 'granted') {
      Alert.alert(
        'Location Permission Required',
        'HASS needs location access to send your position during emergencies.',
        [{ text: 'OK' }]
      );
      return false;
    }

    // Background permission (Android only)
    if (Platform.OS === 'android') {
      const { status: backgroundStatus } = await Location.requestBackgroundPermissionsAsync();
      if (backgroundStatus !== 'granted') {
        Alert.alert(
          'Background Location',
          'HASS works better with background location access during emergencies.',
          [{ text: 'OK' }]
        );
      }
    }

    return true;
  } catch (error) {
    console.error('Permission request error:', error);
    return false;
  }
}

export async function checkLocationEnabled(): Promise<boolean> {
  try {
    return await Location.hasServicesEnabledAsync();
  } catch (error) {
    console.error('Check location services error:', error);
    return false;
  }
}

// =============================================
// Get Current Location
// =============================================

export async function getCurrentLocation(): Promise<LocationData | null> {
  try {
    // Check permission first and request if needed
    const { status: fgStatus } = await Location.getForegroundPermissionsAsync();
    if (fgStatus !== 'granted') {
      const { status: reqStatus } = await Location.requestForegroundPermissionsAsync();
      if (reqStatus !== 'granted') {
        console.warn('Location permission not granted');
        return null;
      }
    }

    const enabled = await checkLocationEnabled();
    if (!enabled) {
      console.warn('Location services not enabled on device');
      // Try last known location before giving up
      const lastLoc = await Location.getLastKnownPositionAsync();
      if (lastLoc) {
        return {
          latitude: lastLoc.coords.latitude,
          longitude: lastLoc.coords.longitude,
          accuracy: lastLoc.coords.accuracy || 0,
          altitude: lastLoc.coords.altitude || undefined,
          heading: lastLoc.coords.heading || undefined,
          speed: lastLoc.coords.speed || undefined,
          timestamp: lastLoc.timestamp,
        };
      }
      return null;
    }

    try {
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      return {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        accuracy: location.coords.accuracy || 0,
        altitude: location.coords.altitude || undefined,
        heading: location.coords.heading || undefined,
        speed: location.coords.speed || undefined,
        timestamp: location.timestamp,
      };
    } catch (locErr) {
      console.warn('getCurrentPositionAsync failed, trying getLastKnownPositionAsync:', locErr);
      const lastLoc = await Location.getLastKnownPositionAsync();
      if (lastLoc) {
        return {
          latitude: lastLoc.coords.latitude,
          longitude: lastLoc.coords.longitude,
          accuracy: lastLoc.coords.accuracy || 0,
          altitude: lastLoc.coords.altitude || undefined,
          heading: lastLoc.coords.heading || undefined,
          speed: lastLoc.coords.speed || undefined,
          timestamp: lastLoc.timestamp,
        };
      }
      return null;
    }
  } catch (error) {
    console.error('Get current location error:', error);
    return null;
  }
}

// =============================================
// Background Location Tracking
// =============================================

let isTaskDefined = false;

export function defineLocationTask(callback: (location: LocationData) => void) {
  if (isTaskDefined) return;

  TaskManager.defineTask(LOCATION_TASK_NAME, async ({ data, error }) => {
    if (error) {
      console.error('Location task error:', error);
      return;
    }
    if (data) {
      const { locations } = data as any;
      if (locations && locations.length > 0) {
        const loc = locations[0];
        callback({
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
          accuracy: loc.coords.accuracy || 0,
          altitude: loc.coords.altitude || undefined,
          heading: loc.coords.heading || undefined,
          speed: loc.coords.speed || undefined,
          timestamp: loc.timestamp,
        });
      }
    }
  });

  isTaskDefined = true;
}

export async function startTracking(
  taskName: string,
  callback: (location: LocationData) => void
): Promise<Location.LocationSubscription | null> {
  try {
    // Define task (registers background task handler if used)
    defineLocationTask(callback);

    // Use ONLY background updates — foreground watchPositionAsync duplicates
    // every fix and causes 2x DB inserts / 2x realtime broadcasts / 2x offline queue writes.
    // Background task already runs while app is foregrounded too.
    await Location.startLocationUpdatesAsync(taskName, {
      accuracy: Location.Accuracy.BestForNavigation,
      timeInterval: 10000, // 10 seconds
      distanceInterval: 10, // 10 meters
      foregroundService: {
        notificationTitle: 'HASS Active',
        notificationBody: 'Tracking your location for emergency',
        notificationColor: '#EC4899',
      },
    });

    return null;
  } catch (error) {
    console.error('Start tracking error:', error);
    return null;
  }
}

export async function stopTracking(subscription: Location.LocationSubscription) {
  try {
    subscription.remove();
    await Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME);
  } catch (error) {
    console.error('Stop tracking error:', error);
  }
}

// =============================================
// Battery Status
// =============================================

// Note: React Native does not expose battery level without a native module.
// We return -1 to indicate "unavailable" so callers know the data is missing
// rather than misleading them with a fake 85%.
export async function getBatteryLevel(): Promise<number> {
  try {
    // If expo-battery is installed in the future, use:
    // import * as Battery from 'expo-battery';
    // return Math.round(await Battery.getBatteryLevelAsync() * 100);
    return -1; // Unavailable — install expo-battery to enable
  } catch (error) {
    return -1;
  }
}

// =============================================
// Calculate Distance
// =============================================

export function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371e3; // Earth radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // Distance in meters
}

export const locationService = {
  requestLocationPermissions,
  checkLocationEnabled,
  getCurrentLocation,
  startTracking,
  stopTracking,
  getBatteryLevel,
  calculateDistance,
};
