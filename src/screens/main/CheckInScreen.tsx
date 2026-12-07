// =============================================
// HASS - Safety Check-In Screen
// Matches Image 3: Duration selectors, Recipient toggles, Live Timer & Escalation
// =============================================

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as Haptics from 'expo-haptics';
import { Colors, Radius, Spacing } from '../../theme';
import { Header, Card } from '../../components';
import { useHASS } from '../../context/HASSContext';
import { supabase } from '../../services/supabase';
import { notificationService } from '../../services/notifications';

interface Props {
  navigation?: any;
}

type DurationKey = '15m' | '30m' | '1h' | '2h';

export default function CheckInScreen({ navigation }: Props) {
  const { actions: sosActions } = useHASS();

  const [selectedDuration, setSelectedDuration] = useState<DurationKey>('30m');
  const [notifyPrimary, setNotifyPrimary] = useState(true);
  const [notify112, setNotify112] = useState(true);
  const [primaryCount, setPrimaryCount] = useState(1);

  // Active Timer State
  const [isActive, setIsActive] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(30 * 60);
  const [totalSeconds, setTotalSeconds] = useState(30 * 60);

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    loadContactsCount();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  async function loadContactsCount() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { count } = await supabase
        .from('contacts')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('type', 'primary');
      if (count && count > 0) {
        setPrimaryCount(count);
      }
    } catch (e) {
      console.warn('Contacts count error:', e);
    }
  }

  function getSecondsFromKey(key: DurationKey): number {
    switch (key) {
      case '15m': return 15 * 60;
      case '30m': return 30 * 60;
      case '1h': return 60 * 60;
      case '2h': return 120 * 60;
    }
  }

  async function handleStartCheckIn() {
    const secs = getSecondsFromKey(selectedDuration);
    setRemainingSeconds(secs);
    setTotalSeconds(secs);
    setIsActive(true);

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    // Schedule background watchdog push notifications (2 min warning & expiration alert)
    await notificationService.scheduleCheckInWatchdog(secs);

    // Start background interval
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current!);
          handleTimerExpired();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }

  async function handleTimerExpired() {
    setIsActive(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);

    // Automatically escalate emergency SOS to contacts
    sosActions.triggerSOS();

    Alert.alert(
      '🚨 SAFETY ALERT: Check-In Expired!',
      'You did not check in before the timer expired. Unsafe condition detected: Emergency SOS and your location have been escalated to your trusted contacts!',
      [
        {
          text: 'View Emergency Status',
          onPress: () => navigation?.navigate('SOS'),
        },
        {
          text: "I'm Safe (Cancel Alert)",
          onPress: handleConfirmSafe,
          style: 'cancel',
        },
      ]
    );
  }

  async function handleConfirmSafe() {
    if (timerRef.current) clearInterval(timerRef.current);
    setIsActive(false);
    // Cancel scheduled watchdog notifications
    await notificationService.cancelAllNotifications();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert('Checked In ✅', 'Your safety check-in was confirmed. Stay safe!');
  }

  async function handleAdd15Mins() {
    const newRemaining = remainingSeconds + 15 * 60;
    setRemainingSeconds(newRemaining);
    setTotalSeconds((prev) => prev + 15 * 60);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    // Reschedule notifications for the extended time
    await notificationService.cancelAllNotifications();
    await notificationService.scheduleCheckInWatchdog(newRemaining);
  }

  async function handleCancelCheckIn() {
    Alert.alert(
      'Cancel Safety Check-In',
      'Are you sure you want to stop this check-in session?',
      [
        { text: 'Keep Running', style: 'cancel' },
        {
          text: 'Stop Session',
          style: 'destructive',
          onPress: async () => {
            if (timerRef.current) clearInterval(timerRef.current);
            setIsActive(false);
            await notificationService.cancelAllNotifications();
          },
        },
      ]
    );
  }

  function formatTime(seconds: number): string {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) {
      return `${hrs}h ${mins.toString().padStart(2, '0')}m ${secs.toString().padStart(2, '0')}s`;
    }
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar style="light" backgroundColor={Colors.background} />

      <Header
        title="Safety Check-in"
        subtitle="Automatic emergency escalation timer"
        showBack
        onBackPress={() => navigation?.goBack()}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {!isActive ? (
          /* Configure Check-In State (Matches Image 3) */
          <>
            <View style={styles.introHeader}>
              <Text style={styles.mainTitle}>Safety Check-in</Text>
              <Text style={styles.mainSubtitle}>
                Set a timer. If you don't check in before it expires, your emergency contacts will be alerted.
              </Text>
            </View>

            {/* Duration Card */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>Duration</Text>
              <View style={styles.durationRow}>
                {(['15m', '30m', '1h', '2h'] as DurationKey[]).map((dur) => {
                  const isSelected = selectedDuration === dur;
                  return (
                    <TouchableOpacity
                      key={dur}
                      style={[styles.durationPill, isSelected && styles.durationPillSelected]}
                      onPress={() => setSelectedDuration(dur)}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.durationText,
                          isSelected && styles.durationTextSelected,
                        ]}
                      >
                        {dur}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Notify Contacts on Expiry Card */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>Notify Contacts on Expiry</Text>

              {/* Primary Contacts */}
              <TouchableOpacity
                style={styles.checkboxRow}
                onPress={() => setNotifyPrimary(!notifyPrimary)}
                activeOpacity={0.8}
              >
                <View style={[styles.checkbox, notifyPrimary && styles.checkboxActive]}>
                  {notifyPrimary && <Text style={styles.checkmark}>✔</Text>}
                </View>
                <Text style={styles.checkboxText}>
                  Primary Emergency Contacts ({primaryCount})
                </Text>
              </TouchableOpacity>

              {/* Emergency Services */}
              <TouchableOpacity
                style={[styles.checkboxRow, { marginTop: Spacing.md }]}
                onPress={() => setNotify112(!notify112)}
                activeOpacity={0.8}
              >
                <View style={[styles.checkbox, notify112 && styles.checkboxActive]}>
                  {notify112 && <Text style={styles.checkmark}>✔</Text>}
                </View>
                <Text style={styles.checkboxText}>
                  Emergency Services (112 Alert)
                </Text>
              </TouchableOpacity>
            </View>

            {/* Start Button */}
            <TouchableOpacity
              style={styles.startBtn}
              onPress={handleStartCheckIn}
              activeOpacity={0.8}
            >
              <Text style={styles.startBtnText}>START SAFETY CHECK-IN</Text>
            </TouchableOpacity>
          </>
        ) : (
          /* Active Countdown Timer State */
          <View style={styles.activeTimerCard}>
            <View style={styles.timerHeader}>
              <Text style={styles.activePulseIcon}>⏰</Text>
              <Text style={styles.activeTitle}>CHECK-IN TIMER ACTIVE</Text>
            </View>

            <View style={styles.countdownBox}>
              <Text style={styles.countdownTime}>{formatTime(remainingSeconds)}</Text>
              <Text style={styles.countdownSub}>Remaining until auto-alert</Text>
            </View>

            <View style={styles.progressContainer}>
              <View
                style={[
                  styles.progressBar,
                  { width: `${Math.max(5, (remainingSeconds / totalSeconds) * 100)}%` },
                ]}
              />
            </View>

            <Text style={styles.activeNotice}>
              If unconfirmed, HASS will automatically send your live location and emergency distress alert to your emergency contacts.
            </Text>

            {/* Action Buttons */}
            <TouchableOpacity
              style={styles.confirmSafeBtn}
              onPress={handleConfirmSafe}
              activeOpacity={0.8}
            >
              <Text style={styles.confirmSafeText}>✔ I'M SAFE (CONFIRM NOW)</Text>
            </TouchableOpacity>

            <View style={styles.secondaryActions}>
              <TouchableOpacity
                style={styles.addTimeBtn}
                onPress={handleAdd15Mins}
                activeOpacity={0.8}
              >
                <Text style={styles.addTimeText}>+15 Mins</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.cancelSessionBtn}
                onPress={handleCancelCheckIn}
                activeOpacity={0.8}
              >
                <Text style={styles.cancelSessionText}>Cancel Timer</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
  scrollContent: {
    padding: Spacing.lg,
  },
  introHeader: {
    marginBottom: Spacing.xl,
  },
  mainTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: '#FFFFFF',
    marginBottom: 6,
  },
  mainSubtitle: {
    fontSize: 15,
    color: '#9A9AA8',
    lineHeight: 22,
  },
  sectionCard: {
    backgroundColor: '#131316',
    borderRadius: Radius.lg,
    padding: Spacing.base,
    borderWidth: 1,
    borderColor: '#262630',
    marginBottom: Spacing.lg,
  },
  sectionLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: Spacing.base,
  },
  durationRow: {
    flexDirection: 'row',
    gap: 10,
  },
  durationPill: {
    flex: 1,
    height: 48,
    borderRadius: Radius.md,
    backgroundColor: '#1E1E24',
    borderWidth: 1.5,
    borderColor: '#2E2E38',
    alignItems: 'center',
    justifyContent: 'center',
  },
  durationPillSelected: {
    backgroundColor: '#BA0035',
    borderColor: '#E21E49',
  },
  durationText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#9A9AA8',
  },
  durationTextSelected: {
    color: '#FFFFFF',
    fontWeight: '900',
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: '#64748B',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  checkboxActive: {
    backgroundColor: '#E21E49',
    borderColor: '#E21E49',
  },
  checkmark: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  checkboxText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  startBtn: {
    height: 56,
    borderRadius: Radius.md,
    backgroundColor: '#E21E49',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.base,
  },
  startBtnText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.8,
  },
  activeTimerCard: {
    backgroundColor: '#131316',
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: '#262630',
    alignItems: 'center',
  },
  timerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  activePulseIcon: {
    fontSize: 24,
    marginRight: 8,
  },
  activeTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#F59E0B',
    letterSpacing: 0.8,
  },
  countdownBox: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  countdownTime: {
    fontSize: 48,
    fontWeight: '900',
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  countdownSub: {
    fontSize: 13,
    color: '#9A9AA8',
    marginTop: 4,
    fontWeight: '600',
  },
  progressContainer: {
    width: '100%',
    height: 8,
    backgroundColor: '#1E1E24',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: Spacing.lg,
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#10B981',
    borderRadius: 4,
  },
  activeNotice: {
    fontSize: 13,
    color: '#9A9AA8',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: Spacing.xl,
  },
  confirmSafeBtn: {
    width: '100%',
    height: 54,
    backgroundColor: '#10B981',
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  confirmSafeText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  secondaryActions: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  addTimeBtn: {
    flex: 1,
    height: 48,
    borderWidth: 1,
    borderColor: '#3F3F47',
    backgroundColor: '#1E1E24',
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addTimeText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  cancelSessionBtn: {
    flex: 1,
    height: 48,
    borderWidth: 1,
    borderColor: '#450A0A',
    backgroundColor: '#1E1417',
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelSessionText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F87171',
  },
});
