// =============================================
// HASS - Nearby Emergency & Essential Services Service
// Google Places API integration with OpenStreetMap Overpass & Local Directory Fallback
// Discovers Hospitals, Police Stations, Fire Stations, Pharmacies, Blood Banks, etc.
// =============================================

import { Linking, Platform } from 'react-native';
import Constants from 'expo-constants';

export type EmergencyCategory =
  | 'hospital'
  | 'police'
  | 'fire'
  | 'pharmacy'
  | 'blood_bank'
  | 'government'
  | 'safe_place';

export interface EmergencyPlace {
  id: string;
  name: string;
  category: EmergencyCategory;
  latitude: number;
  longitude: number;
  address: string;
  distanceKm: number;
  distanceText: string;
  phone?: string;
  rating?: number;
  isOpen?: boolean;
  source: 'google_places' | 'osm' | 'directory';
}

export const EMERGENCY_CATEGORY_CONFIG: Record<
  EmergencyCategory,
  { emoji: string; label: string; color: string; bgColor: string; defaultPhone: string; priority: number }
> = {
  hospital: {
    emoji: '🏥',
    label: 'Hospitals & Trauma',
    color: '#EF4444',
    bgColor: 'rgba(239, 68, 68, 0.16)',
    defaultPhone: '108',
    priority: 1,
  },
  police: {
    emoji: '👮',
    label: 'Police Stations',
    color: '#3B82F6',
    bgColor: 'rgba(59, 130, 246, 0.16)',
    defaultPhone: '112',
    priority: 2,
  },
  fire: {
    emoji: '🚒',
    label: 'Fire Stations',
    color: '#F97316',
    bgColor: 'rgba(249, 115, 22, 0.16)',
    defaultPhone: '101',
    priority: 3,
  },
  pharmacy: {
    emoji: '💊',
    label: '24/7 Pharmacies',
    color: '#10B981',
    bgColor: 'rgba(16, 185, 129, 0.16)',
    defaultPhone: '104',
    priority: 4,
  },
  blood_bank: {
    emoji: '🩸',
    label: 'Blood Banks',
    color: '#DC2626',
    bgColor: 'rgba(220, 38, 38, 0.16)',
    defaultPhone: '104',
    priority: 5,
  },
  government: {
    emoji: '🏛️',
    label: 'Government / Relief',
    color: '#8B5CF6',
    bgColor: 'rgba(139, 92, 246, 0.16)',
    defaultPhone: '1077',
    priority: 6,
  },
  safe_place: {
    emoji: '🚻',
    label: 'Safe Public Places',
    color: '#06B6D4',
    bgColor: 'rgba(6, 182, 212, 0.16)',
    defaultPhone: '112',
    priority: 7,
  },
};

class EmergencyPlacesService {
  private getGoogleApiKey(): string | null {
    return (
      process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ||
      Constants.expoConfig?.extra?.googleMapsApiKey ||
      null
    );
  }

  /**
   * Calculate distance between two coordinates using Haversine formula
   */
  calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): { km: number; text: string } {
    const R = 6371; // Earth radius in km
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const km = R * c;

    if (km < 1) {
      return { km, text: `${Math.round(km * 1000)}m away` };
    }
    return { km, text: `${km.toFixed(1)} km away` };
  }

  /**
   * Fetch nearby emergency places around user's GPS coordinates
   */
  async fetchNearbyPlaces(
    userLat: number,
    userLng: number,
    categoryFilter: EmergencyCategory | 'all' = 'all',
    radiusMeters: number = 5000
  ): Promise<EmergencyPlace[]> {
    const maxRadiusKm = radiusMeters / 1000;
    let places: EmergencyPlace[] = [];

    // Query OpenStreetMap Nominatim for real nearby places around live GPS
    try {
      places = await this.fetchFromNominatim(userLat, userLng, categoryFilter, maxRadiusKm);
    } catch (err) {
      console.warn('OSM Nominatim fetch error:', err);
    }

    // STRICT DISTANCE FILTER: Only genuine places within max radius (default <= 5km)
    places = places.filter((p) => p.distanceKm <= maxRadiusKm);

    // Filter by category if specific category requested
    if (categoryFilter !== 'all') {
      places = places.filter((p) => p.category === categoryFilter);
    }

    // Sort by Emergency Priority first, then by closest distance
    places.sort((a, b) => {
      const priorityA = EMERGENCY_CATEGORY_CONFIG[a.category]?.priority || 99;
      const priorityB = EMERGENCY_CATEGORY_CONFIG[b.category]?.priority || 99;
      if (priorityA !== priorityB && categoryFilter === 'all') {
        return priorityA - priorityB;
      }
      return a.distanceKm - b.distanceKm;
    });

    return places;
  }

  /**
   * Query OpenStreetMap Nominatim API for real nearby hospitals, police, etc.
   */
  private async fetchFromNominatim(
    lat: number,
    lng: number,
    category: EmergencyCategory | 'all',
    maxRadiusKm: number = 5.0
  ): Promise<EmergencyPlace[]> {
    let terms: { term: string; cat: EmergencyCategory }[] = [];
    if (category === 'hospital') {
      terms = [{ term: 'hospital', cat: 'hospital' }];
    } else if (category === 'police') {
      terms = [{ term: 'police station', cat: 'police' }];
    } else if (category === 'fire') {
      terms = [{ term: 'fire station', cat: 'fire' }];
    } else if (category === 'pharmacy') {
      terms = [{ term: 'pharmacy', cat: 'pharmacy' }];
    } else if (category === 'blood_bank') {
      terms = [{ term: 'blood bank', cat: 'blood_bank' }];
    } else {
      // 'all'
      terms = [
        { term: 'hospital', cat: 'hospital' },
        { term: 'police station', cat: 'police' },
        { term: 'pharmacy', cat: 'pharmacy' },
      ];
    }

    const delta = (maxRadiusKm / 111) * 1.15;
    const viewbox = `${lng - delta},${lat + delta},${lng + delta},${lat - delta}`;
    const results: EmergencyPlace[] = [];
    const seenIds = new Set<string>();

    for (const { term, cat } of terms) {
      try {
        const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
          term
        )}&format=json&addressdetails=1&lat=${lat}&lon=${lng}&bounded=1&viewbox=${viewbox}&limit=8`;

        const res = await fetch(url, {
          headers: {
            'User-Agent': 'HASS-Safety-App/1.0',
            Accept: 'application/json',
          },
          signal: AbortSignal.timeout(5000),
        });

        if (!res.ok) continue;

        const data = await res.json();
        if (Array.isArray(data)) {
          for (const item of data) {
            const pLat = parseFloat(item.lat);
            const pLon = parseFloat(item.lon);
            if (isNaN(pLat) || isNaN(pLon)) continue;

            const dist = this.calculateDistance(lat, lng, pLat, pLon);
            // Strict distance check: only if near!
            if (dist.km > maxRadiusKm) continue;

            const id = `osm-${item.place_id || item.osm_id || Math.random()}`;
            if (seenIds.has(id)) continue;
            seenIds.add(id);

            const rawName =
              item.name ||
              (item.display_name ? item.display_name.split(',')[0] : `${EMERGENCY_CATEGORY_CONFIG[cat].label}`);

            const addressParts = item.display_name
              ? item.display_name.split(',').slice(1, 4).map((s: string) => s.trim()).join(', ')
              : 'Local Area';

            results.push({
              id,
              name: rawName,
              category: cat,
              latitude: pLat,
              longitude: pLon,
              address: addressParts || item.display_name || 'Nearby Emergency Service',
              distanceKm: dist.km,
              distanceText: dist.text,
              phone: EMERGENCY_CATEGORY_CONFIG[cat]?.defaultPhone || '112',
              isOpen: true,
              source: 'osm',
            });
          }
        }
      } catch (err) {
        console.warn(`Nominatim search error for ${term}:`, err);
      }
    }

    return results;
  }

  /**
   * Launch official turn-by-turn navigation in Google Maps app
   */
  openGoogleMapsDirections(userLat: number, userLng: number, destLat: number, destLng: number, name?: string) {
    const encodedName = name ? encodeURIComponent(name) : '';
    const googleUrl = `https://www.google.com/maps/dir/?api=1&origin=${userLat},${userLng}&destination=${destLat},${destLng}&travelmode=driving${
      encodedName ? `&query=${encodedName}` : ''
    }`;

    Linking.openURL(googleUrl).catch((err) => {
      console.error('Could not open Google Maps navigation:', err);
    });
  }

  /**
   * Direct dial phone call to place
   */
  makeCall(phoneNumber?: string) {
    const raw = phoneNumber || '112';
    const cleaned = raw.replace(/[^\d+]/g, '');
    const url = `tel:${cleaned}`;
    Linking.openURL(url).catch((err) => {
      console.error('Could not dial emergency phone:', err);
    });
  }
}

export const emergencyPlacesService = new EmergencyPlacesService();
