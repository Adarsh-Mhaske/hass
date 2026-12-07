// =============================================
// HASS - Device Safety Status Service
// Real-time Monitoring for Battery, Network, GPS & Guard
// =============================================

import * as Battery from 'expo-battery';
import * as Location from 'expo-location';
import NetInfo, { NetInfoState, NetInfoStateType } from '@react-native-community/netinfo';

export interface DeviceSafetyStatus {
  gpsStatus: 'ACTIVE' | 'SEARCHING' | 'DISABLED';
  netStatus: 'WIFI' | 'CELLULAR' | 'OFFLINE';
  guardStatus: 'ACTIVE' | 'STANDBY';
  batteryLevel: number; // 0-100
  isCharging: boolean;
}

export const deviceStatusService = {
  async getStatus(): Promise<DeviceSafetyStatus> {
    // 1. Battery
    let batteryLevel = 100;
    let isCharging = false;
    try {
      const level = await Battery.getBatteryLevelAsync();
      if (level >= 0) {
        batteryLevel = Math.round(level * 100);
      }
      const batteryState = await Battery.getBatteryStateAsync();
      isCharging = batteryState === Battery.BatteryState.CHARGING;
    } catch (e) {
      console.warn('Battery status fetch note:', e);
    }

    // 2. Network
    let netStatus: 'WIFI' | 'CELLULAR' | 'OFFLINE' = 'OFFLINE';
    try {
      const net = await NetInfo.fetch();
      if (!net.isConnected) {
        netStatus = 'OFFLINE';
      } else if (net.type === NetInfoStateType.wifi) {
        netStatus = 'WIFI';
      } else if (net.type === NetInfoStateType.cellular) {
        netStatus = 'CELLULAR';
      } else {
        netStatus = 'WIFI';
      }
    } catch (e) {
      console.warn('Net status fetch note:', e);
    }

    // 3. GPS
    let gpsStatus: 'ACTIVE' | 'SEARCHING' | 'DISABLED' = 'DISABLED';
    try {
      const enabled = await Location.hasServicesEnabledAsync();
      if (!enabled) {
        gpsStatus = 'DISABLED';
      } else {
        const { status } = await Location.getForegroundPermissionsAsync();
        gpsStatus = status === 'granted' ? 'ACTIVE' : 'SEARCHING';
      }
    } catch (e) {
      console.warn('GPS status fetch note:', e);
    }

    return {
      gpsStatus,
      netStatus,
      guardStatus: 'ACTIVE',
      batteryLevel,
      isCharging,
    };
  },

  subscribeToStatus(onChange: (status: DeviceSafetyStatus) => void) {
    let current: DeviceSafetyStatus = {
      gpsStatus: 'ACTIVE',
      netStatus: 'WIFI',
      guardStatus: 'ACTIVE',
      batteryLevel: 100,
      isCharging: false,
    };

    // Initial fetch
    this.getStatus().then((s) => {
      current = s;
      onChange(current);
    });

    // Battery listeners
    const batSub = Battery.addBatteryLevelListener(({ batteryLevel }) => {
      current = { ...current, batteryLevel: Math.round(batteryLevel * 100) };
      onChange(current);
    });

    // NetInfo listener
    const netUnsub = NetInfo.addEventListener((net: NetInfoState) => {
      let netStatus: 'WIFI' | 'CELLULAR' | 'OFFLINE' = 'OFFLINE';
      if (!net.isConnected) {
        netStatus = 'OFFLINE';
      } else if (net.type === NetInfoStateType.wifi) {
        netStatus = 'WIFI';
      } else if (net.type === NetInfoStateType.cellular) {
        netStatus = 'CELLULAR';
      } else {
        netStatus = 'WIFI';
      }
      current = { ...current, netStatus };
      onChange(current);
    });

    return () => {
      batSub.remove();
      netUnsub();
    };
  },
};
