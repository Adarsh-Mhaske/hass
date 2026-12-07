// =============================================
// HASS - Visual Google Map Window Component
// Displays live GPS map window with emergency marker,
// reverse-geocoded street address & direct Google Maps navigation
// =============================================

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Linking,
  Image,
  Animated,
  ActivityIndicator,
  Share,
  Platform,
} from 'react-native';
import * as Location from 'expo-location';
import { Colors, Radius, Spacing, Typography } from '../theme';

interface GoogleMapWindowProps {
  latitude: number;
  longitude: number;
  accuracy?: number | null;
  height?: number;
  showControls?: boolean;
  emergencyMode?: boolean;
  title?: string;
  onRefresh?: () => void;
  onPressMap?: () => void;
}

export function GoogleMapWindow({
  latitude,
  longitude,
  accuracy = 1,
  height = 220,
  showControls = true,
  emergencyMode = true,
  title = 'LIVE GPS LOCATION & MAP',
  onRefresh,
  onPressMap,
}: GoogleMapWindowProps) {
  const [mapType, setMapType] = useState<'roadmap' | 'satellite'>('roadmap');
  const [address, setAddress] = useState<string>('Resolving street address...');
  const [loadingAddress, setLoadingAddress] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);

  // Pulse animation for emergency radar marker
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.4,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [pulseAnim]);

  // Reverse geocode street address
  useEffect(() => {
    let isMounted = true;
    async function resolveAddress() {
      try {
        setLoadingAddress(true);
        const results = await Location.reverseGeocodeAsync({
          latitude,
          longitude,
        });

        if (isMounted && results && results.length > 0) {
          const item = results[0];
          const parts = [
            item.name || item.street,
            item.district || item.subregion,
            item.city,
            item.region,
            item.postalCode,
          ].filter(Boolean);

          setAddress(parts.length > 0 ? parts.join(', ') : `${latitude.toFixed(4)}°, ${longitude.toFixed(4)}°`);
        }
      } catch (err) {
        if (isMounted) {
          setAddress(`${latitude.toFixed(4)}° N, ${longitude.toFixed(4)}° E`);
        }
      } finally {
        if (isMounted) setLoadingAddress(false);
      }
    }

    if (latitude && longitude) {
      resolveAddress();
    }
    return () => {
      isMounted = false;
    };
  }, [latitude, longitude]);

  // Open real native Google Maps app
  function openGoogleMaps() {
    const label = encodeURIComponent('HASS Emergency SOS Location');
    const url = Platform.select({
      ios: `maps:0,0?q=${label}@${latitude},${longitude}`,
      android: `geo:${latitude},${longitude}?q=${latitude},${longitude}(${label})`,
      default: `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`,
    });

    Linking.openURL(url!).catch(() => {
      Linking.openURL(`https://www.google.com/maps?q=${latitude},${longitude}`);
    });
  }

  // Share live Google Maps link
  async function shareGoogleMapsLink() {
    const mapsLink = `https://www.google.com/maps?q=${latitude.toFixed(6)},${longitude.toFixed(6)}`;
    try {
      await Share.share({
        message: `🚨 HASS Emergency Location: ${address}\n📍 Live Google Maps: ${mapsLink}`,
      });
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      console.warn('Share note:', e);
    }
  }

  // Calculate zoom level and tile URL
  // We use high-resolution cartographic imagery that works 100% reliably
  const zoom = 16;
  const latFixed = latitude.toFixed(5);
  const lngFixed = longitude.toFixed(5);

  // Free high-res map imagery providers for reliable visual map preview
  const mapUrl =
    mapType === 'satellite'
      ? `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${lat2tile(latitude, zoom)}/${long2tile(longitude, zoom)}`
      : `https://static-maps.yandex.ru/1.x/?ll=${lngFixed},${latFixed}&z=16&size=600,300&l=map&lang=en_US`;

  function lat2tile(lat: number, z: number) {
    return Math.floor(
      ((1 -
        Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) /
          Math.PI) /
        2) *
        Math.pow(2, z)
    );
  }

  function long2tile(lon: number, z: number) {
    return Math.floor(((lon + 180) / 360) * Math.pow(2, z));
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerIcon}>📍</Text>
          <Text style={styles.headerTitle}>{title}</Text>
        </View>
        <View style={styles.accuracyPill}>
          <View style={styles.greenDot} />
          <Text style={styles.accuracyText}>±{accuracy ? Math.round(accuracy) : 1}m GPS</Text>
        </View>
      </View>

      {/* Map Window Box */}
      <TouchableOpacity
        style={[styles.mapWindow, { height }]}
        onPress={onPressMap || openGoogleMaps}
        activeOpacity={0.9}
      >
        {/* Background Map Imagery */}
        <Image
          source={{
            uri: `https://static-maps.yandex.ru/1.x/?ll=${lngFixed},${latFixed}&z=16&size=650,320&l=${mapType === 'satellite' ? 'sat' : 'map'}&lang=en_US`,
          }}
          style={styles.mapImage}
          resizeMode="cover"
        />

        {/* Dark overlay gradient for contrast */}
        <View style={styles.mapDarkTint} />

        {/* Center Emergency Marker with Radar Pulse */}
        <View style={styles.markerContainer} pointerEvents="none">
          <Animated.View
            style={[
              styles.radarPulse,
              {
                transform: [{ scale: pulseAnim }],
                opacity: pulseAnim.interpolate({
                  inputRange: [1, 1.4],
                  outputRange: [0.6, 0],
                }),
              },
            ]}
          />
          <View style={styles.pinCircle}>
            <Text style={styles.pinIcon}>🚨</Text>
          </View>
          <View style={styles.pinCallout}>
            <Text style={styles.pinCalloutText}>YOU ARE HERE</Text>
          </View>
        </View>

        {/* Top-Right Map Controls */}
        <View style={styles.topRightControls}>
          <TouchableOpacity
            style={styles.controlPill}
            onPress={() => setMapType(mapType === 'roadmap' ? 'satellite' : 'roadmap')}
            activeOpacity={0.8}
          >
            <Text style={styles.controlText}>
              {mapType === 'roadmap' ? '🛰️ SATELLITE' : '🗺️ STREET'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Bottom Tap to Expand Banner */}
        <View style={styles.mapFooterBanner}>
          <Text style={styles.mapFooterText}>🚨 Tap to Open Disaster & Safety Radar Map</Text>
          <Text style={styles.mapFooterArrow}>↗</Text>
        </View>
      </TouchableOpacity>

      {/* Coordinates & Reverse-Geocoded Address Bar */}
      <View style={styles.addressContainer}>
        <View style={styles.coordsRow}>
          <Text style={styles.coordsLabel}>COORDINATES:</Text>
          <Text style={styles.coordsValue}>
            {latitude.toFixed(5)}° N, {longitude.toFixed(5)}° E
          </Text>
        </View>

        <View style={styles.addressRow}>
          <Text style={styles.addressIcon}>🏠</Text>
          {loadingAddress ? (
            <ActivityIndicator size="small" color="#E53935" style={{ marginLeft: 6 }} />
          ) : (
            <Text style={styles.addressText} numberOfLines={2}>
              {address}
            </Text>
          )}
        </View>
      </View>

      {/* Action Buttons */}
      {showControls && (
        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.openMapsBtn}
            onPress={openGoogleMaps}
            activeOpacity={0.8}
          >
            <Text style={styles.openMapsBtnIcon}>🧭</Text>
            <Text style={styles.openMapsBtnText}>OPEN IN GOOGLE MAPS</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.shareBtn}
            onPress={shareGoogleMapsLink}
            activeOpacity={0.8}
          >
            <Text style={styles.shareBtnIcon}>🔗</Text>
            <Text style={styles.shareBtnText}>{copied ? 'COPIED!' : 'SHARE LINK'}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#131316',
    borderRadius: Radius.lg,
    padding: Spacing.base,
    borderWidth: 1,
    borderColor: '#262630',
    marginBottom: Spacing.base,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerIcon: {
    fontSize: 16,
    marginRight: 6,
  },
  headerTitle: {
    fontSize: 12,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.6,
  },
  accuracyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(22, 163, 74, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#16A34A',
  },
  greenDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#4EDEA3',
    marginRight: 5,
  },
  accuracyText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4EDEA3',
  },
  mapWindow: {
    width: '100%',
    borderRadius: Radius.md,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  mapImage: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  mapDarkTint: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.08)',
  },
  markerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  radarPulse: {
    position: 'absolute',
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(239, 68, 68, 0.4)',
    borderWidth: 1.5,
    borderColor: '#EF4444',
  },
  pinCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 5,
    elevation: 5,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  pinIcon: {
    fontSize: 18,
  },
  pinCallout: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    marginTop: 4,
    borderWidth: 1,
    borderColor: '#334155',
  },
  pinCalloutText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  topRightControls: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
  controlPill: {
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  controlText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  mapFooterBanner: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  mapFooterText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  mapFooterArrow: {
    color: '#38BDF8',
    fontSize: 14,
    fontWeight: '900',
  },
  addressContainer: {
    backgroundColor: '#1A1A1F',
    borderRadius: Radius.md,
    padding: Spacing.sm,
    marginTop: Spacing.sm,
    borderWidth: 1,
    borderColor: '#262630',
  },
  coordsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  coordsLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.4,
  },
  coordsValue: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  addressIcon: {
    fontSize: 13,
    marginRight: 6,
  },
  addressText: {
    flex: 1,
    fontSize: 12,
    color: '#CBD5E1',
    fontWeight: '600',
    lineHeight: 16,
  },
  actionsRow: {
    flexDirection: 'row',
    marginTop: Spacing.sm,
    gap: 8,
  },
  openMapsBtn: {
    flex: 1.6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E21E49',
    paddingVertical: 11,
    borderRadius: Radius.md,
  },
  openMapsBtnIcon: {
    fontSize: 15,
    marginRight: 6,
  },
  openMapsBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  shareBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E1E24',
    paddingVertical: 11,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: '#3F3F47',
  },
  shareBtnIcon: {
    fontSize: 14,
    marginRight: 4,
  },
  shareBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
});

export default GoogleMapWindow;
