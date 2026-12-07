// =============================================
// HASS - Home Screen (Main Dashboard)
// Friendly, Warm & Reassuring Design with AI Advisor & Radar Hub
// =============================================

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Animated,
  Image,
  Linking,
  Dimensions,
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import NetInfo from '@react-native-community/netinfo';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import {
  Card,
  StatusBadge,
  Divider,
  PermissionModal,
  HowSOSWorksModal,
  FAQModal,
  ContactSupportModal,
  DeviceSafetyStatusCard,
  SafetyAIAdvisorModal,
  GoogleMapWindow,
} from '../../components';
import { Colors, Typography, Spacing, Radius, Shadow } from '../../theme';
import { useHASS } from '../../context/HASSContext';
import { supabase } from '../../services/supabase';
import { permissionService } from '../../services/permissionService';
import { locationService } from '../../services/location';
import { profileService } from '../../services/profileService';

const { width } = Dimensions.get('window');

interface Props {
  navigation?: any;
}

interface DashboardStats {
  userName: string;
  totalContacts: number;
  verifiedContacts: number;
  activeSOS: boolean;
  checkInEnabled: boolean;
}

export default function HomeMainScreen({ navigation }: Props) {
  const { state: sosState } = useHASS();
  const [stats, setStats] = useState<DashboardStats>({
    userName: 'User',
    totalContacts: 0,
    verifiedContacts: 0,
    activeSOS: false,
    checkInEnabled: false,
  });
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Pulse animation for circular SOS button
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.05,
          duration: 1800,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1800,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, []);

  // Permissions state
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [requestingPerms, setRequestingPerms] = useState(false);
  const [permsGranted, setPermsGranted] = useState(true);

  // Network state
  const [isOnline, setIsOnline] = useState(true);

  // Modals state
  const [howWorksVisible, setHowWorksVisible] = useState(false);
  const [faqVisible, setFaqVisible] = useState(false);
  const [supportVisible, setSupportVisible] = useState(false);
  const [aiAdvisorVisible, setAiAdvisorVisible] = useState(false);
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number; accuracy?: number } | null>(null);

  useEffect(() => {
    checkPermissionsStatus();
    loadCurrentLocation();

    const netUnsub = NetInfo.addEventListener((state) => {
      setIsOnline(!!state.isConnected);
    });
    return () => {
      if (netUnsub) netUnsub();
    };
  }, []);

  // Refresh stats & profile photo whenever screen gains focus
  useFocusEffect(
    useCallback(() => {
      loadDashboardStats();
    }, [])
  );

  async function loadCurrentLocation() {
    try {
      const loc = await locationService.getCurrentLocation();
      if (loc) setUserLocation(loc);
    } catch (e) {
      console.warn('Location load note:', e);
    }
  }

  async function checkPermissionsStatus() {
    try {
      const summary = await permissionService.checkAllPermissions();
      setPermsGranted(summary.allGranted);
      if (!summary.allGranted) {
        setShowPermissionModal(true);
      }
    } catch (err) {
      console.warn('Permission status check err:', err);
    }
  }

  async function handleGrantPermissions() {
    setRequestingPerms(true);
    try {
      const result = await permissionService.requestAllPermissions();
      setPermsGranted(result.allGranted);
      setShowPermissionModal(false);
    } catch (err) {
      console.error('Request permissions error:', err);
    } finally {
      setRequestingPerms(false);
    }
  }

  // Re-sync activeSOS whenever the global SOS state changes
  useEffect(() => {
    setStats((prev) => ({ ...prev, activeSOS: sosState.state === 'active' }));
  }, [sosState.state]);

  async function loadDashboardStats() {
    try {
      // 1. Load cached local profile for instantaneous photo & name
      const localProfile = await profileService.getProfile();
      if (localProfile) {
        setPhotoUri(localProfile.photoUri || null);
        if (localProfile.name) {
          setStats((prev) => ({ ...prev, userName: localProfile.name }));
        }
      }

      // 2. Fetch latest profile & contact count from Supabase
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from('users')
        .select('name, photo_url')
        .eq('id', user.id)
        .maybeSingle();

      const { count: totalContacts } = await supabase
        .from('contacts')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id);

      const { count: verifiedContacts } = await supabase
        .from('contacts')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('is_verified', true);

      const googleName = user.user_metadata?.full_name || user.user_metadata?.name || '';
      let bestName = profile?.name || localProfile?.name;
      if (!bestName || bestName === 'Adarsh' || bestName === 'User') {
        bestName = googleName || bestName || 'User';
      }

      const bestPhoto =
        localProfile?.photoUri ||
        profile?.photo_url ||
        user.user_metadata?.avatar_url ||
        user.user_metadata?.picture ||
        null;

      if (bestPhoto) {
        setPhotoUri(bestPhoto);
      }

      setStats({
        userName: bestName,
        totalContacts: totalContacts || 0,
        verifiedContacts: verifiedContacts || 0,
        activeSOS: sosState.state === 'active',
        checkInEnabled: false,
      });
    } catch (error) {
      console.error('Dashboard stats error:', error);
    }
  }

  async function onRefresh() {
    setRefreshing(true);
    await loadDashboardStats();
    await loadCurrentLocation();
    setRefreshing(false);
  }

  function navigateToSOS() {
    navigation?.navigate('SOS');
  }

  function navigateToContacts() {
    navigation?.navigate('Contacts');
  }

  function navigateToCheckIn() {
    navigation?.navigate('CheckIn');
  }

  function navigateToSettings() {
    navigation?.navigate('Settings');
  }

  // Time-aware friendly greeting
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar style="light" backgroundColor="#0B0F17" />

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.secondary}
            colors={[Colors.secondary]}
          />
        }
      >
        {/* Friendly Top Header with Profile Photo */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.greetingPillRow}>
              <Text style={styles.greetingText}>{getGreeting()}, 👋</Text>
              <View style={styles.protectionPill}>
                <View style={styles.protectionDot} />
                <Text style={styles.protectionPillText}>PROTECTED</Text>
              </View>
            </View>
            <Text style={styles.userNameText}>{stats.userName}</Text>
            <Text style={styles.headerSubtext}>Live Safety Net Active • GPS Connected</Text>
          </View>

          <View style={styles.headerRight}>
            <TouchableOpacity
              style={styles.profileButton}
              onPress={navigateToSettings}
              activeOpacity={0.8}
            >
              {photoUri ? (
                <Image source={{ uri: photoUri }} style={styles.profileAvatarImg} />
              ) : (
                <View style={styles.profileAvatarFallback}>
                  <Text style={styles.profileAvatarInitial}>
                    {stats.userName ? stats.userName.charAt(0).toUpperCase() : '👤'}
                  </Text>
                </View>
              )}
              {/* Online Safe Badge Dot */}
              <View style={styles.avatarOnlineBadge} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Central Reassuring Circular Hero SOS Button */}
        <View style={styles.sosHeroContainer}>
          <Animated.View
            style={[
              styles.sosOuterGlow,
              {
                transform: [{ scale: pulseAnim }],
              },
            ]}
          >
            <View style={styles.sosMiddleRing}>
              <TouchableOpacity
                style={styles.sosCircularButton}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                  navigateToSOS();
                }}
                activeOpacity={0.85}
              >
                <View style={styles.shieldWrapper}>
                  <Ionicons name="shield-checkmark" size={44} color="#FFFFFF" />
                  <View style={styles.shieldGleam} />
                </View>
                <Text style={styles.sosButtonTitle}>EMERGENCY SOS</Text>
                <Text style={styles.sosButtonSubtitle}>Tap to Open Safety Protocol</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
          <View style={styles.sosHelpHintRow}>
            <Ionicons name="lock-closed" size={12} color="#34D399" />
            <Text style={styles.sosHelpHintText}>
              1-Tap alerts all emergency contacts & 112 with live GPS
            </Text>
          </View>
        </View>

        {/* INTELLIGENT SAFETY & RADAR HUB (Arranged Cohesively) */}
        <View style={styles.hubSection}>
          <View style={styles.hubHeaderRow}>
            <View>
              <Text style={styles.hubPreTitle}>INTELLIGENT PROTECTION</Text>
              <Text style={styles.hubMainTitle}>Safety Radar & AI Advisor</Text>
            </View>
            <View style={styles.livePulsePill}>
              <View style={styles.livePulseDot} />
              <Text style={styles.livePulseText}>LIVE</Text>
            </View>
          </View>

          {/* 1. HASS AI Safety Advisor Card */}
          <TouchableOpacity
            style={styles.aiAdvisorCard}
            onPress={() => setAiAdvisorVisible(true)}
            activeOpacity={0.85}
          >
            <View style={styles.aiLeftCol}>
              <View style={styles.aiIconCircle}>
                <Text style={styles.aiEmojiText}>✨</Text>
              </View>
            </View>
            <View style={styles.aiContentCol}>
              <View style={styles.aiBadgeRow}>
                <Text style={styles.aiBadgeLabel}>AI ASSISTANT</Text>
                <Text style={styles.aiChip}>Gemini 1.5</Text>
              </View>
              <Text style={styles.aiCardTitle}>HASS Safety AI Advisor</Text>
              <Text style={styles.aiCardDesc}>
                Instant emergency first-aid, night risk analysis & guidance
              </Text>
            </View>
            <View style={styles.aiArrowBtn}>
              <Ionicons name="sparkles" size={18} color="#C084FC" />
            </View>
          </TouchableOpacity>

          {/* 2. Safety & Disaster Radar Banner */}
          <TouchableOpacity
            style={styles.disasterRadarCard}
            onPress={() => navigation?.navigate('SafetyMap')}
            activeOpacity={0.85}
          >
            <View style={styles.radarLeftCol}>
              <View style={styles.radarIconCircle}>
                <Text style={styles.radarEmojiText}>🛰️</Text>
              </View>
            </View>
            <View style={styles.radarContentCol}>
              <View style={styles.radarBadgeRow}>
                <View style={styles.radarLiveDot} />
                <Text style={styles.radarBadgeLabel}>SAFETY RADAR</Text>
                <Text style={styles.radarChip}>Satellite Layer</Text>
              </View>
              <Text style={styles.radarCardTitle}>Disaster & Hazard Map</Text>
              <Text style={styles.radarCardDesc}>
                Real-time map of accidents, floods, fires & road hazards
              </Text>
            </View>
            <View style={styles.radarArrowBtn}>
              <Ionicons name="map" size={18} color="#38BDF8" />
            </View>
          </TouchableOpacity>

          {/* 3. Embedded Live Mini Radar Window (Directly linked to Safety Map) */}
          <View style={styles.mapWindowWrapper}>
            <GoogleMapWindow
              latitude={userLocation?.latitude || 20.9320}
              longitude={userLocation?.longitude || 77.7523}
              accuracy={userLocation?.accuracy || 1}
              height={175}
              title="LIVE RADAR MAP PREVIEW"
              onPressMap={() => navigation?.navigate('SafetyMap')}
            />
          </View>
        </View>

        {/* Quick Actions 2x2 Grid (Friendly Pastel Colors) */}
        <View style={styles.actionGrid}>
          {/* Card 1: Contacts */}
          <TouchableOpacity
            style={styles.gridCard}
            onPress={navigateToContacts}
            activeOpacity={0.75}
          >
            <View style={[styles.gridIconBox, { backgroundColor: 'rgba(56, 189, 248, 0.12)' }]}>
              <Ionicons name="people" size={22} color="#38BDF8" />
            </View>
            <Text style={styles.gridCardTitle}>Guardians</Text>
            <Text style={styles.gridCardSub}>{stats.totalContacts} Contacts saved</Text>
          </TouchableOpacity>

          {/* Card 2: Check-In */}
          <TouchableOpacity
            style={styles.gridCard}
            onPress={navigateToCheckIn}
            activeOpacity={0.75}
          >
            <View style={[styles.gridIconBox, { backgroundColor: 'rgba(52, 211, 153, 0.12)' }]}>
              <Ionicons name="checkmark-circle" size={22} color="#34D399" />
            </View>
            <Text style={styles.gridCardTitle}>Safe Check-In</Text>
            <Text style={styles.gridCardSub}>1-Tap 'I am safe' SMS</Text>
          </TouchableOpacity>

          {/* Card 3: Safety Protocol */}
          <TouchableOpacity
            style={styles.gridCard}
            onPress={() => setHowWorksVisible(true)}
            activeOpacity={0.75}
          >
            <View style={[styles.gridIconBox, { backgroundColor: 'rgba(168, 85, 247, 0.12)' }]}>
              <Ionicons name="shield" size={22} color="#A855F7" />
            </View>
            <Text style={styles.gridCardTitle}>Safety Guide</Text>
            <Text style={styles.gridCardSub}>How SOS works</Text>
          </TouchableOpacity>

          {/* Card 4: Settings */}
          <TouchableOpacity
            style={styles.gridCard}
            onPress={navigateToSettings}
            activeOpacity={0.75}
          >
            <View style={[styles.gridIconBox, { backgroundColor: 'rgba(251, 191, 36, 0.12)' }]}>
              <Ionicons name="person-circle" size={22} color="#FBBF24" />
            </View>
            <Text style={styles.gridCardTitle}>My Profile</Text>
            <Text style={styles.gridCardSub}>Medical ID & ICE</Text>
          </TouchableOpacity>
        </View>

        {/* Device Safety & Hardware Status */}
        <DeviceSafetyStatusCard onPressDiagnostics={() => setShowPermissionModal(true)} />

        {/* Emergency Quick Helplines Row */}
        <View style={styles.helplinesCard}>
          <Text style={styles.helplinesTitle}>NATIONAL EMERGENCY HELPLINES (1-TAP CALL)</Text>
          <View style={styles.helplinesRow}>
            <TouchableOpacity
              style={styles.helplinePill}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                Linking.openURL('tel:112');
              }}
              activeOpacity={0.75}
            >
              <Text style={styles.helplineIcon}>👮</Text>
              <Text style={styles.helplineLabel}>112</Text>
              <Text style={styles.helplineSub}>Police</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.helplinePill}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                Linking.openURL('tel:108');
              }}
              activeOpacity={0.75}
            >
              <Text style={styles.helplineIcon}>🚑</Text>
              <Text style={styles.helplineLabel}>108</Text>
              <Text style={styles.helplineSub}>Ambulance</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.helplinePill}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                Linking.openURL('tel:1091');
              }}
              activeOpacity={0.75}
            >
              <Text style={styles.helplineIcon}>👩</Text>
              <Text style={styles.helplineLabel}>1091</Text>
              <Text style={styles.helplineSub}>Women</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.helplinePill}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                Linking.openURL('tel:101');
              }}
              activeOpacity={0.75}
            >
              <Text style={styles.helplineIcon}>🚒</Text>
              <Text style={styles.helplineLabel}>101</Text>
              <Text style={styles.helplineSub}>Fire</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Help Links */}
        <View style={styles.helpSection}>
          <TouchableOpacity
            style={styles.helpItem}
            onPress={() => setHowWorksVisible(true)}
            activeOpacity={0.7}
          >
            <Text style={styles.helpText}>📖 How HASS Emergency Works</Text>
            <Ionicons name="chevron-forward" size={16} color="#64748B" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.helpItem}
            onPress={() => setFaqVisible(true)}
            activeOpacity={0.7}
          >
            <Text style={styles.helpText}>❓ FAQ & Safety Questions</Text>
            <Ionicons name="chevron-forward" size={16} color="#64748B" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.helpItem}
            onPress={() => setSupportVisible(true)}
            activeOpacity={0.7}
          >
            <Text style={styles.helpText}>📧 Contact Support & Safety Team</Text>
            <Ionicons name="chevron-forward" size={16} color="#64748B" />
          </TouchableOpacity>
        </View>

        {/* Version & Copyright */}
        <Text style={styles.version}>HASS v1.0.0 • Created by AM</Text>
      </ScrollView>

      {/* Permissions Modal */}
      <PermissionModal
        visible={showPermissionModal}
        onRequestPermissions={handleGrantPermissions}
        onDismiss={() => setShowPermissionModal(false)}
        loading={requestingPerms}
      />

      {/* Help & Support Modals */}
      <HowSOSWorksModal
        visible={howWorksVisible}
        onClose={() => setHowWorksVisible(false)}
      />
      <FAQModal
        visible={faqVisible}
        onClose={() => setFaqVisible(false)}
      />
      <ContactSupportModal
        visible={supportVisible}
        onClose={() => setSupportVisible(false)}
      />
      <SafetyAIAdvisorModal
        visible={aiAdvisorVisible}
        onClose={() => setAiAdvisorVisible(false)}
        onStartCheckIn={navigateToCheckIn}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0F17',
  },
  flex: { flex: 1 },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: Spacing.base,
    marginBottom: Spacing.base,
  },
  headerLeft: {
    flex: 1,
    marginRight: 12,
  },
  greetingPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  greetingText: {
    fontSize: 14,
    color: '#94A3B8',
    fontWeight: '600',
  },
  protectionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(52, 211, 153, 0.12)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.25)',
  },
  protectionDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#34D399',
    marginRight: 4,
  },
  protectionPillText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#34D399',
    letterSpacing: 0.5,
  },
  userNameText: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  headerSubtext: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  headerRight: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#161F30',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#38BDF8',
    position: 'relative',
    shadowColor: '#38BDF8',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  profileAvatarImg: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  profileAvatarFallback: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileAvatarInitial: {
    fontSize: 20,
    fontWeight: '800',
    color: '#38BDF8',
  },
  avatarOnlineBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#10B981',
    borderWidth: 2,
    borderColor: '#0B0F17',
  },
  sosHeroContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 20,
  },
  sosOuterGlow: {
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(226, 30, 73, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sosMiddleRing: {
    width: 224,
    height: 224,
    borderRadius: 112,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 60, 95, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sosCircularButton: {
    width: 196,
    height: 196,
    borderRadius: 98,
    backgroundColor: '#E11D48',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#E11D48',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.6,
    shadowRadius: 22,
    elevation: 12,
  },
  shieldWrapper: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
    position: 'relative',
  },
  shieldGleam: {
    position: 'absolute',
    width: 2,
    height: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
    top: 12,
    left: 23,
    borderRadius: 1,
  },
  sosButtonTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.8,
    textAlign: 'center',
  },
  sosButtonSubtitle: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: 3,
    textAlign: 'center',
  },
  sosHelpHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(52, 211, 153, 0.08)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
    marginTop: 14,
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.15)',
    gap: 6,
  },
  sosHelpHintText: {
    fontSize: 11,
    color: '#CBD5E1',
    fontWeight: '600',
  },
  hubSection: {
    marginBottom: Spacing.xl,
  },
  hubHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingHorizontal: 2,
  },
  hubPreTitle: {
    fontSize: 10,
    fontWeight: '900',
    color: '#64748B',
    letterSpacing: 0.8,
  },
  hubMainTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#F8FAFC',
    marginTop: 2,
  },
  livePulsePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  livePulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#38BDF8',
    marginRight: 5,
  },
  livePulseText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#38BDF8',
    letterSpacing: 0.5,
  },
  aiAdvisorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#121124',
    borderRadius: 18,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.25)',
  },
  aiLeftCol: {
    marginRight: 12,
  },
  aiIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(168, 85, 247, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.3)',
  },
  aiEmojiText: {
    fontSize: 20,
  },
  aiContentCol: {
    flex: 1,
  },
  aiBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  aiBadgeLabel: {
    fontSize: 9,
    fontWeight: '900',
    color: '#C084FC',
    letterSpacing: 0.6,
  },
  aiChip: {
    fontSize: 9,
    fontWeight: '700',
    color: '#94A3B8',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  aiCardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  aiCardDesc: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
    lineHeight: 15,
  },
  aiArrowBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(168, 85, 247, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  disasterRadarCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0E1726',
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
  },
  radarLeftCol: {
    marginRight: 12,
  },
  radarIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
  },
  radarEmojiText: {
    fontSize: 20,
  },
  radarContentCol: {
    flex: 1,
  },
  radarBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  radarLiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#38BDF8',
  },
  radarBadgeLabel: {
    fontSize: 9,
    fontWeight: '900',
    color: '#38BDF8',
    letterSpacing: 0.6,
  },
  radarChip: {
    fontSize: 9,
    fontWeight: '700',
    color: '#94A3B8',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  radarCardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  radarCardDesc: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
    lineHeight: 15,
  },
  radarArrowBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  mapWindowWrapper: {
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
    marginBottom: Spacing.xl,
  },
  gridCard: {
    width: (width - 48 - 12) / 2,
    backgroundColor: '#111622',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  gridIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  gridCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  gridCardSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  helplinesCard: {
    backgroundColor: '#101622',
    borderRadius: 18,
    padding: 14,
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  helplinesTitle: {
    fontSize: 10,
    fontWeight: '900',
    color: '#64748B',
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  helplinesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  helplinePill: {
    flex: 1,
    backgroundColor: '#0B0F17',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 4,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  helplineIcon: {
    fontSize: 18,
    marginBottom: 2,
  },
  helplineLabel: {
    fontSize: 13,
    fontWeight: '900',
    color: '#F8FAFC',
  },
  helplineSub: {
    fontSize: 9,
    fontWeight: '700',
    color: '#94A3B8',
    marginTop: 1,
  },
  helpSection: {
    marginBottom: Spacing.lg,
  },
  helpItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  helpText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#CBD5E1',
  },
  version: {
    fontSize: 11,
    color: '#475569',
    textAlign: 'center',
    marginTop: Spacing.base,
  },
});
