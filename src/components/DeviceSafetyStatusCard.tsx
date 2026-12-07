// =============================================
// HASS - Device Safety Status Card Component
// Matches Image 1 & 4: GPS, NET, GUARD, BAT badges
// =============================================

import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { Colors, Typography, Spacing, Radius } from '../theme';
import { deviceStatusService, DeviceSafetyStatus } from '../services/deviceStatusService';

interface Props {
  onPressDiagnostics?: () => void;
}

export function DeviceSafetyStatusCard({ onPressDiagnostics }: Props) {
  const [status, setStatus] = useState<DeviceSafetyStatus>({
    gpsStatus: 'ACTIVE',
    netStatus: 'WIFI',
    guardStatus: 'ACTIVE',
    batteryLevel: 100,
    isCharging: false,
  });

  useEffect(() => {
    const unsub = deviceStatusService.subscribeToStatus((newStatus) => {
      setStatus(newStatus);
    });
    return () => {
      unsub();
    };
  }, []);

  function handleBadgePress(type: string) {
    if (onPressDiagnostics) {
      onPressDiagnostics();
      return;
    }
    switch (type) {
      case 'gps':
        Alert.alert('GPS Status', `Satellite Location: ${status.gpsStatus}\nHigh-accuracy GPS is enabled for emergency dispatch.`);
        break;
      case 'net':
        Alert.alert('Network Status', `Connection Type: ${status.netStatus}\nOffline queue is ready to auto-sync when online.`);
        break;
      case 'guard':
        Alert.alert('Guard Status', `Sensor Monitor: ${status.guardStatus}\nZero-Cloud emergency engine is active.`);
        break;
      case 'bat':
        Alert.alert('Battery Status', `Battery Level: ${status.batteryLevel}%\nCharging: ${status.isCharging ? 'Yes' : 'No'}`);
        break;
    }
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>DEVICE SAFETY STATUS</Text>

      <View style={styles.badgesContainer}>
        {/* GPS Badge */}
        <TouchableOpacity
          style={styles.badge}
          activeOpacity={0.7}
          onPress={() => handleBadgePress('gps')}
        >
          <Text style={styles.badgeIcon}>📍</Text>
          <Text style={styles.badgeText}>GPS: {status.gpsStatus}</Text>
        </TouchableOpacity>

        {/* Network Badge */}
        <TouchableOpacity
          style={styles.badge}
          activeOpacity={0.7}
          onPress={() => handleBadgePress('net')}
        >
          <Text style={styles.badgeIcon}>📶</Text>
          <Text style={styles.badgeText}>NET: {status.netStatus}</Text>
        </TouchableOpacity>

        {/* Guard Badge */}
        <TouchableOpacity
          style={styles.badge}
          activeOpacity={0.7}
          onPress={() => handleBadgePress('guard')}
        >
          <Text style={styles.badgeIcon}>🛡️</Text>
          <Text style={styles.badgeText}>GUARD: {status.guardStatus}</Text>
        </TouchableOpacity>

        {/* Battery Badge */}
        <TouchableOpacity
          style={styles.badge}
          activeOpacity={0.7}
          onPress={() => handleBadgePress('bat')}
        >
          <Text style={styles.badgeIcon}>{status.isCharging ? '⚡' : '🔋'}</Text>
          <Text style={styles.badgeText}>BAT: {status.batteryLevel}%</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#131316',
    borderRadius: Radius.lg,
    padding: Spacing.base,
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: '#262630',
  },
  title: {
    fontSize: 12,
    fontWeight: '800',
    color: '#9A9AA8',
    letterSpacing: 0.8,
    marginBottom: Spacing.md,
    textTransform: 'uppercase',
  },
  badgesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E1E24',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2E2E38',
  },
  badgeIcon: {
    fontSize: 13,
    marginRight: 6,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
});
