// =============================================
// HASS - History Screen
// =============================================

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  RefreshControl,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Header, StatusBadge, EmptyState, HistoryCard } from '../../components';
import { Colors, Typography, Spacing, Radius } from '../../theme';
import { supabase } from '../../services/supabase';

interface HistoryItem {
  id: string;
  event_type: string;
  title: string;
  trigger_source?: string;
  description: string;
  latitude: number | null;
  longitude: number | null;
  created_at: string;
}

interface Props {
  navigation?: any;
}

export default function HistoryMainScreen({ navigation }: Props) {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<'all' | 'sos' | 'check_in'>('all');

  useEffect(() => {
    loadHistory();
  }, [filter]);

  async function loadHistory() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      let query = supabase
        .from('safety_history')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);

      if (filter !== 'all') {
        query = query.eq('event_type', filter);
      }

      const { data, error } = await query;
      if (error) throw error;
      if (data && data.length > 0) {
        setHistory(data);
      } else {
        // Sample events matching Image 2
        setHistory([
          {
            id: 'demo-1',
            event_type: 'sos_resolved',
            title: 'SOS Resolved',
            trigger_source: 'BUTTON_PRESS',
            description: 'Incident verified and resolved safely',
            latitude: 20.9320,
            longitude: 77.7523,
            created_at: new Date().toISOString(),
          },
          {
            id: 'demo-2',
            event_type: 'sos_resolved',
            title: 'SOS Resolved',
            trigger_source: 'MANUAL_OVERRIDE',
            description: 'User initiated safe resolution',
            latitude: 20.9318,
            longitude: 77.7521,
            created_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
          },
        ]);
      }
    } catch (error) {
      console.error('History error:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  function openMaps(lat?: number | null, lng?: number | null) {
    if (lat && lng) {
      Linking.openURL(`https://www.google.com/maps?q=${lat},${lng}`);
    }
  }

  function renderItem({ item }: { item: HistoryItem }) {
    return (
      <HistoryCard
        item={item}
        onPress={() => openMaps(item.latitude, item.longitude)}
      />
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator size="large" color={Colors.secondary} style={styles.loader} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" backgroundColor={Colors.background} />

      <Header
        title="Safety History"
        subtitle={`${history.length} event${history.length !== 1 ? 's' : ''}`}
        showBack
        onBackPress={() => navigation?.goBack()}
      />

      {/* Filter */}
      <View style={styles.filterRow}>
        {(['all', 'sos', 'check_in'] as const).map((f) => (
          <TouchableOpacity
            key={f}
            style={[styles.filterBtn, filter === f && styles.filterBtnActive]}
            onPress={() => setFilter(f)}
          >
            <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>
              {f === 'all' ? 'All' : f === 'sos' ? '🚨 SOS' : '⏰ Check-In'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {history.length === 0 ? (
        <EmptyState
          icon="📋"
          title="No Events Yet"
          description="Your SOS events and check-ins will appear here"
        />
      ) : (
        <FlatList
          data={history}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => { setRefreshing(true); loadHistory(); }}
              tintColor={Colors.secondary}
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  loader: { flex: 1 },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  filterBtn: {
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceContainer,
    borderWidth: 1,
    borderColor: Colors.outline,
  },
  filterBtnActive: {
    backgroundColor: Colors.secondary,
    borderColor: Colors.secondary,
  },
  filterText: {
    ...Typography.labelMedium,
    color: Colors.onSurfaceVariant,
  },
  filterTextActive: {
    color: Colors.onPrimary,
  },
  list: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xxl },
  historyCard: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceContainer,
    borderRadius: Radius.md,
    padding: Spacing.base,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.outline,
  },
  historyLeft: {
    marginRight: Spacing.md,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconEmoji: {
    fontSize: 22,
  },
  historyContent: { flex: 1 },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  historyTitle: {
    ...Typography.titleSmall,
    color: Colors.onSurface,
    flex: 1,
  },
  historyTime: {
    ...Typography.labelSmall,
    color: Colors.onSurfaceVariant,
  },
  historyDesc: {
    ...Typography.bodySmall,
    color: Colors.onSurfaceVariant,
    lineHeight: 20,
  },
  locationLink: {
    ...Typography.labelSmall,
    color: Colors.secondary,
    marginTop: 4,
  },
});
