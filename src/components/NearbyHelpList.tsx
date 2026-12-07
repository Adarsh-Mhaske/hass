// =============================================
// HASS - Nearby Emergency Help List Component
// Renders hospitals, police stations, fire stations, pharmacies with 1-tap Call & Directions
// =============================================

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Linking,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import {
  EmergencyPlace,
  EmergencyCategory,
  EMERGENCY_CATEGORY_CONFIG,
  emergencyPlacesService,
} from '../services/emergencyPlacesService';
import { Colors, Radius, Spacing, Typography } from '../theme';

interface Props {
  userLatitude?: number;
  userLongitude?: number;
  onPlaceSelected?: (place: EmergencyPlace) => void;
  compact?: boolean;
}

export function NearbyHelpList({
  userLatitude,
  userLongitude,
  onPlaceSelected,
  compact = false,
}: Props) {
  const [places, setPlaces] = useState<EmergencyPlace[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<EmergencyCategory | 'all'>('all');

  useEffect(() => {
    if (userLatitude && userLongitude) {
      loadPlaces();
    } else {
      setLoading(true);
    }
  }, [userLatitude, userLongitude, activeCategory]);

  async function loadPlaces() {
    if (!userLatitude || !userLongitude) return;
    setLoading(true);
    try {
      const results = await emergencyPlacesService.fetchNearbyPlaces(
        userLatitude,
        userLongitude,
        activeCategory,
        5000
      );
      setPlaces(results);
    } catch (err) {
      console.warn('Load emergency places error:', err);
    } finally {
      setLoading(false);
    }
  }

  function handleCall(phone?: string) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    emergencyPlacesService.makeCall(phone);
  }

  function handleDirections(place: EmergencyPlace) {
    if (!userLatitude || !userLongitude) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    emergencyPlacesService.openGoogleMapsDirections(
      userLatitude,
      userLongitude,
      place.latitude,
      place.longitude,
      place.name
    );
  }

  const categoryKeys: (EmergencyCategory | 'all')[] = [
    'all',
    'hospital',
    'police',
    'fire',
    'pharmacy',
    'blood_bank',
    'government',
  ];

  return (
    <View style={styles.container}>
      {/* Header Bar */}
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleRow}>
          <Text style={styles.sectionEmoji}>🏥</Text>
          <Text style={styles.sectionTitle}>NEARBY EMERGENCY HELP</Text>
          <View style={styles.radiusTag}>
            <Text style={styles.radiusTagText}>≤ 5 km</Text>
          </View>
        </View>
        <TouchableOpacity style={styles.refreshBtn} onPress={loadPlaces} activeOpacity={0.7}>
          <Ionicons name="refresh" size={16} color="#94A3B8" />
        </TouchableOpacity>
      </View>

      {/* Category Filter Chips Bar */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterScroll}
      >
        {categoryKeys.map((cat) => {
          const isAll = cat === 'all';
          const conf = isAll ? null : EMERGENCY_CATEGORY_CONFIG[cat as EmergencyCategory];
          const isSelected = activeCategory === cat;

          return (
            <TouchableOpacity
              key={cat}
              style={[
                styles.filterChip,
                isSelected && styles.filterChipSelected,
                isSelected && conf && { borderColor: conf.color },
              ]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setActiveCategory(cat);
              }}
              activeOpacity={0.7}
            >
              <Text style={styles.filterEmoji}>{isAll ? '🌐' : conf?.emoji}</Text>
              <Text
                style={[
                  styles.filterText,
                  isSelected && styles.filterTextSelected,
                  isSelected && conf && { color: conf.color },
                ]}
              >
                {isAll ? 'All Services' : conf?.label.split(' ')[0]}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Place Cards List */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color="#38BDF8" />
          <Text style={styles.loadingText}>
            {!userLatitude || !userLongitude
              ? 'Acquiring live GPS location...'
              : 'Locating verified hospitals & police stations within 5 km...'}
          </Text>
        </View>
      ) : places.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="location-outline" size={26} color="#64748B" style={{ marginBottom: 4 }} />
          <Text style={styles.emptyTitle}>No Emergency Services Within 5 km</Text>
          <Text style={styles.emptySubtitle}>
            Only real places close to your GPS location are shown. Dial emergency helplines directly:
          </Text>

          <View style={styles.helplineGrid}>
            <TouchableOpacity
              style={[styles.helplineCard, { backgroundColor: '#DC2626' }]}
              onPress={() => handleCall('112')}
              activeOpacity={0.8}
            >
              <Ionicons name="call" size={14} color="#FFFFFF" />
              <Text style={styles.helplineCardNum}>112</Text>
              <Text style={styles.helplineCardLabel}>Police</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.helplineCard, { backgroundColor: '#B91C1C' }]}
              onPress={() => handleCall('108')}
              activeOpacity={0.8}
            >
              <Ionicons name="call" size={14} color="#FFFFFF" />
              <Text style={styles.helplineCardNum}>108</Text>
              <Text style={styles.helplineCardLabel}>Ambulance</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.helplineCard, { backgroundColor: '#C2410C' }]}
              onPress={() => handleCall('101')}
              activeOpacity={0.8}
            >
              <Ionicons name="call" size={14} color="#FFFFFF" />
              <Text style={styles.helplineCardNum}>101</Text>
              <Text style={styles.helplineCardLabel}>Fire</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.helplineCard, { backgroundColor: '#7C3AED' }]}
              onPress={() => handleCall('1091')}
              activeOpacity={0.8}
            >
              <Ionicons name="call" size={14} color="#FFFFFF" />
              <Text style={styles.helplineCardNum}>1091</Text>
              <Text style={styles.helplineCardLabel}>Women Helpline</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View style={styles.placesList}>
          {places.map((place) => {
            const conf = EMERGENCY_CATEGORY_CONFIG[place.category] || EMERGENCY_CATEGORY_CONFIG.hospital;

            return (
              <TouchableOpacity
                key={place.id}
                style={styles.placeCard}
                onPress={() => onPlaceSelected && onPlaceSelected(place)}
                activeOpacity={0.9}
              >
                {/* Top Row: Category Pill & Distance */}
                <View style={styles.cardTopRow}>
                  <View style={[styles.categoryBadge, { backgroundColor: conf.bgColor }]}>
                    <Text style={styles.categoryEmoji}>{conf.emoji}</Text>
                    <Text style={[styles.categoryLabel, { color: conf.color }]}>{conf.label}</Text>
                  </View>

                  <View style={styles.distancePill}>
                    <Ionicons name="navigate" size={11} color="#38BDF8" style={{ marginRight: 3 }} />
                    <Text style={styles.distanceText}>{place.distanceText}</Text>
                  </View>
                </View>

                {/* Place Name & Address */}
                <Text style={styles.placeName} numberOfLines={1}>
                  {place.name}
                </Text>
                <Text style={styles.placeAddress} numberOfLines={2}>
                  {place.address}
                </Text>

                {/* Meta details (Rating, Open 24 Hours) */}
                <View style={styles.metaRow}>
                  <View style={styles.metaItem}>
                    <Ionicons name="time-outline" size={13} color="#34D399" />
                    <Text style={styles.metaOpenText}>Open 24/7 for Emergency</Text>
                  </View>
                  {place.rating ? (
                    <View style={styles.metaItem}>
                      <Ionicons name="star" size={12} color="#FBBF24" />
                      <Text style={styles.metaRatingText}>{place.rating.toFixed(1)}</Text>
                    </View>
                  ) : null}
                </View>

                {/* Action Buttons: [CALL] and [DIRECTIONS] */}
                <View style={styles.actionsRow}>
                  <TouchableOpacity
                    style={styles.callBtn}
                    onPress={() => handleCall(place.phone)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="call" size={15} color="#FFFFFF" style={{ marginRight: 6 }} />
                    <Text style={styles.callBtnText}>CALL {place.phone || conf.defaultPhone}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.directionsBtn}
                    onPress={() => handleDirections(place)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="navigate" size={15} color="#38BDF8" style={{ marginRight: 6 }} />
                    <Text style={styles.directionsBtnText}>DIRECTIONS</Text>
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: Spacing.base,
    marginBottom: Spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
    paddingHorizontal: 2,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionEmoji: {
    fontSize: 16,
    marginRight: 6,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.8,
  },
  radiusTag: {
    backgroundColor: '#0F2942',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    marginLeft: 8,
    borderWidth: 1,
    borderColor: '#0284C7',
  },
  radiusTagText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#38BDF8',
    letterSpacing: 0.5,
  },
  refreshBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#1E2538',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterScroll: {
    paddingVertical: 4,
    gap: 8,
    marginBottom: Spacing.sm,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#141824',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: '#242F45',
  },
  filterChipSelected: {
    backgroundColor: '#1E293B',
    borderColor: '#38BDF8',
  },
  filterEmoji: {
    fontSize: 13,
    marginRight: 5,
  },
  filterText: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '600',
  },
  filterTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  loadingContainer: {
    paddingVertical: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 8,
  },
  emptyContainer: {
    padding: Spacing.base,
    alignItems: 'center',
    backgroundColor: '#141824',
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: '#222B40',
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F1F5F9',
    marginTop: 4,
    marginBottom: 4,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 12,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 16,
    marginBottom: Spacing.md,
    paddingHorizontal: 12,
  },
  helplineGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
    width: '100%',
  },
  helplineCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 10,
    minWidth: '45%',
    gap: 6,
  },
  helplineCardNum: {
    fontSize: 14,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  helplineCardLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#E2E8F0',
  },
  placesList: {
    gap: 12,
  },
  placeCard: {
    backgroundColor: '#121622',
    borderRadius: Radius.md,
    padding: Spacing.base,
    borderWidth: 1,
    borderColor: '#1F293D',
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  categoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  categoryEmoji: {
    fontSize: 12,
    marginRight: 4,
  },
  categoryLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  distancePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
  },
  distanceText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#38BDF8',
  },
  placeName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 3,
  },
  placeAddress: {
    fontSize: 12,
    color: '#94A3B8',
    lineHeight: 16,
    marginBottom: 8,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 12,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaOpenText: {
    fontSize: 11,
    color: '#34D399',
    fontWeight: '600',
    marginLeft: 4,
  },
  metaRatingText: {
    fontSize: 11,
    color: '#FBBF24',
    fontWeight: '700',
    marginLeft: 4,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  callBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#DC2626',
    paddingVertical: 10,
    borderRadius: 10,
    shadowColor: '#DC2626',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  callBtnText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  directionsBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E293B',
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#38BDF8',
  },
  directionsBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#38BDF8',
    letterSpacing: 0.3,
  },
});
