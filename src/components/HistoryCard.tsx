// =============================================
// HASS - Modern Safety History Card Component
// Matches Image 2: Left accent border, icon badge, trigger source, status pill
// =============================================

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Radius, Spacing } from '../theme';

export interface HistoryEvent {
  id: string;
  event_type: string;
  title: string;
  trigger_source?: string;
  description?: string;
  created_at: string;
  status_label?: string;
  latitude?: number | null;
  longitude?: number | null;
}

interface Props {
  item: HistoryEvent;
  onPress?: () => void;
}

export function HistoryCard({ item, onPress }: Props) {
  // Format Date & Time: "TODAY" / "1:02 PM", "YESTERDAY" / "1:33 PM"
  const dateObj = new Date(item.created_at);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - dateObj.getTime()) / (1000 * 60 * 60 * 24));

  let dayText = 'TODAY';
  if (diffDays === 1) {
    dayText = 'YESTERDAY';
  } else if (diffDays > 1 && diffDays < 7) {
    dayText = `${diffDays} DAYS AGO`;
  } else if (diffDays >= 7) {
    dayText = dateObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }).toUpperCase();
  }

  const timeText = dateObj.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).toUpperCase();

  // Trigger source fallback
  const triggerSource =
    item.trigger_source ||
    (item.event_type === 'sos'
      ? 'BUTTON_PRESS'
      : item.event_type === 'sos_resolved'
      ? 'MANUAL_OVERRIDE'
      : item.event_type === 'check_in'
      ? 'TIMER_CONFIRMED'
      : 'SYSTEM_EVENT');

  const isResolved =
    item.event_type === 'sos_resolved' ||
    item.status_label === 'RESOLVED' ||
    item.title.toLowerCase().includes('resolved');

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.8}
    >
      {/* Left Red Accent Line */}
      <View style={styles.leftAccent} />

      <View style={styles.mainContent}>
        <View style={styles.topRow}>
          {/* Left Icon Badge */}
          <View style={styles.iconCircle}>
            <Text style={styles.iconEmoji}>🩺</Text>
          </View>

          {/* Title and Trigger */}
          <View style={styles.titleContainer}>
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.triggerSource}>{triggerSource}</Text>
          </View>

          {/* Date & Time Column */}
          <View style={styles.timeColumn}>
            <Text style={styles.dayText}>{dayText}</Text>
            <Text style={styles.timeText}>{timeText}</Text>
          </View>
        </View>

        {/* Status Pill Badge */}
        <View style={styles.statusRow}>
          <View
            style={[
              styles.statusPill,
              isResolved ? styles.statusPillResolved : styles.statusPillActive,
            ]}
          >
            <Text
              style={[
                styles.statusText,
                isResolved ? styles.statusTextResolved : styles.statusTextActive,
              ]}
            >
              {isResolved ? 'RESOLVED' : 'ACTIVE'}
            </Text>
          </View>

          {item.latitude && item.longitude && (
            <Text style={styles.mapHint}>📍 View Location</Text>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#131316',
    borderRadius: Radius.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: '#262630',
    flexDirection: 'row',
    overflow: 'hidden',
  },
  leftAccent: {
    width: 5,
    backgroundColor: '#E53935',
  },
  mainContent: {
    flex: 1,
    padding: Spacing.base,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#1E1417',
    borderWidth: 1,
    borderColor: '#3F1A22',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  iconEmoji: {
    fontSize: 20,
  },
  titleContainer: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  triggerSource: {
    fontSize: 12,
    fontWeight: '700',
    color: '#9A9AA8',
    letterSpacing: 0.5,
  },
  timeColumn: {
    alignItems: 'flex-end',
    marginLeft: Spacing.sm,
  },
  dayText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#9A9AA8',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  timeText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.sm,
    paddingLeft: 42 + Spacing.md,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  statusPillResolved: {
    backgroundColor: 'rgba(22, 163, 74, 0.15)',
    borderColor: '#16A34A',
  },
  statusPillActive: {
    backgroundColor: 'rgba(220, 38, 38, 0.15)',
    borderColor: '#DC2626',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  statusTextResolved: {
    color: '#4EDEA3',
  },
  statusTextActive: {
    color: '#F87171',
  },
  mapHint: {
    fontSize: 11,
    fontWeight: '700',
    color: '#38BDF8',
  },
});
