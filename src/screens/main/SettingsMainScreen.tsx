// =============================================
// HASS - Settings Screen
// Matches Image 2 of Batch 2: Safety Profile, Medical ID, Emergency Protocols & Permissions
// =============================================

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import {
  Header,
  EditProfileModal,
  MedicalIDModal,
  HowSOSWorksModal,
  FAQModal,
  ContactSupportModal,
  PrivacyPolicyModal,
} from '../../components';
import { Colors, Radius, Spacing } from '../../theme';
import { profileService, UserSafetyProfile } from '../../services/profileService';
import { supabase } from '../../services/supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface Props {
  navigation?: any;
}

export default function SettingsMainScreen({ navigation }: Props) {
  const [profile, setProfile] = useState<UserSafetyProfile>({
    name: 'User',
    phone: '',
    parentPhone: '',
    email: '',
    bloodGroup: 'O+ POSITIVE',
    address: '',
    photoUri: null,
  });

  // Emergency Protocols
  const [parentSirenAudio, setParentSirenAudio] = useState(true);
  const [hapticMorse, setHapticMorse] = useState(true);

  // System & Permissions
  const [highAccuracyGps, setHighAccuracyGps] = useState(true);
  const [pushNotifications, setPushNotifications] = useState(true);

  // Modals state
  const [editProfileVisible, setEditProfileVisible] = useState(false);
  const [medicalIdVisible, setMedicalIdVisible] = useState(false);
  const [howWorksVisible, setHowWorksVisible] = useState(false);
  const [faqVisible, setFaqVisible] = useState(false);
  const [supportVisible, setSupportVisible] = useState(false);
  const [privacyVisible, setPrivacyVisible] = useState(false);

  // Theme selection state (dark / light)
  const [selectedTheme, setSelectedTheme] = useState<'dark' | 'light'>('dark');

  useEffect(() => {
    loadProfile();
    AsyncStorage.getItem('hass_app_theme').then((stored) => {
      if (stored === 'light' || stored === 'dark') {
        setSelectedTheme(stored);
      }
    });
  }, []);

  async function loadProfile() {
    const data = await profileService.getProfile();
    setProfile(data);
  }

  async function handleSelectTheme(theme: 'dark' | 'light') {
    setSelectedTheme(theme);
    await AsyncStorage.setItem('hass_app_theme', theme);
    Alert.alert(
      theme === 'dark' ? 'Dark Theme Selected 🌙' : 'Light Theme Selected ☀️',
      theme === 'dark'
        ? 'High-contrast AMOLED dark mode active.'
        : 'Clean daytime white theme active.'
    );
  }

  async function handleLogout() {
    Alert.alert('Log Out', 'Are you sure you want to sign out of HASS?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          await profileService.clearCachedProfile();
          await supabase.auth.signOut();
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar style="light" backgroundColor={Colors.background} />

      <Header
        title="Settings"
        subtitle="Safety preferences & emergency protocols"
        showBack
        onBackPress={() => navigation?.goBack()}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* ============================================= */}
        {/* CARD 1: YOUR SAFETY PROFILE                   */}
        {/* ============================================= */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardHeaderTitle}>YOUR SAFETY PROFILE</Text>
            <TouchableOpacity onPress={() => setEditProfileVisible(true)}>
              <Text style={styles.editLink}>EDIT PROFILE</Text>
            </TouchableOpacity>
          </View>

          {/* User Row */}
          <TouchableOpacity
            style={styles.profileRow}
            onPress={() => setEditProfileVisible(true)}
            activeOpacity={0.7}
          >
            {profile.photoUri ? (
              <Image source={{ uri: profile.photoUri }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarEmoji}>👤</Text>
              </View>
            )}
            <View style={styles.profileTextContainer}>
              <Text style={styles.profileName}>{profile.name}</Text>
              <Text style={styles.profileSubtitle}>
                {profile.phone} • {profile.bloodGroup}
              </Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>

          {/* Subcard: Emergency Medical ID (I.C.E. Card) */}
          <TouchableOpacity
            style={styles.iceCard}
            onPress={() => setMedicalIdVisible(true)}
            activeOpacity={0.8}
          >
            <View style={styles.iceLeft}>
              <Text style={styles.iceHeartIcon}>❤️</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.iceTitle}>Emergency Medical ID (I.C.E. Card)</Text>
                <Text style={styles.iceSub}>
                  First-responder view (Blood Group, Parent Phone, Address)
                </Text>
              </View>
              <Text style={styles.iceChevron}>›</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* ============================================= */}
        {/* CARD 2: EMERGENCY PROTOCOLS                   */}
        {/* ============================================= */}
        <View style={[styles.card, styles.protocolCard]}>
          <View style={styles.leftAccentBar} />

          <View style={styles.protocolCardContent}>
            <Text style={styles.cardHeaderTitle}>EMERGENCY PROTOCOLS</Text>

            {/* Manage Trusted Circle */}
            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => navigation?.navigate('Contacts')}
              activeOpacity={0.7}
            >
              <Text style={styles.menuIcon}>👥</Text>
              <Text style={[styles.menuLabel, { color: '#DC2626', fontWeight: '800' }]}>
                Manage Trusted Circle
              </Text>
              <Text style={styles.chevron}>›</Text>
            </TouchableOpacity>

            {/* Auto Siren Audio on Parent App */}
            <View style={styles.toggleRow}>
              <Text style={styles.toggleIcon}>🔊</Text>
              <View style={styles.toggleTextContainer}>
                <Text style={styles.toggleTitle}>Parent App Siren Alert</Text>
                <Text style={styles.toggleSub}>
                  Send loud emergency siren push alert to parent's phone on SOS
                </Text>
              </View>
              <Switch
                value={parentSirenAudio}
                onValueChange={setParentSirenAudio}
                trackColor={{ false: '#CBD5E1', true: '#0D9488' }}
                thumbColor="#FFFFFF"
              />
            </View>

            {/* SOS Haptic Morse Pulses */}
            <View style={styles.toggleRow}>
              <Text style={styles.toggleIcon}>⚙️</Text>
              <View style={styles.toggleTextContainer}>
                <Text style={styles.toggleTitle}>SOS Haptic Morse Pulses</Text>
                <Text style={styles.toggleSub}>Tactile SOS vibration feedback</Text>
              </View>
              <Switch
                value={hapticMorse}
                onValueChange={setHapticMorse}
                trackColor={{ false: '#CBD5E1', true: '#0D9488' }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>
        </View>

        {/* ============================================= */}
        {/* CARD 3: SYSTEM & PERMISSIONS                  */}
        {/* ============================================= */}
        <View style={styles.card}>
          <Text style={styles.cardHeaderTitle}>SYSTEM & PERMISSIONS</Text>

          {/* High Accuracy GPS */}
          <View style={styles.toggleRow}>
            <Text style={styles.toggleIcon}>✅</Text>
            <View style={styles.toggleTextContainer}>
              <Text style={styles.toggleTitle}>High-Accuracy GPS (±4.8m)</Text>
              <Text style={styles.toggleSub}>Satellite location tracking active</Text>
            </View>
            <Switch
              value={highAccuracyGps}
              onValueChange={setHighAccuracyGps}
              trackColor={{ false: '#CBD5E1', true: '#0D9488' }}
              thumbColor="#FFFFFF"
            />
          </View>

          {/* Push Notifications */}
          <View style={styles.toggleRow}>
            <Text style={styles.toggleIcon}>🔔</Text>
            <View style={styles.toggleTextContainer}>
              <Text style={styles.toggleTitle}>Emergency Push Notifications</Text>
              <Text style={styles.toggleSub}>Instant siren & critical alerts</Text>
            </View>
            <Switch
              value={pushNotifications}
              onValueChange={setPushNotifications}
              trackColor={{ false: '#CBD5E1', true: '#0D9488' }}
              thumbColor="#FFFFFF"
            />
          </View>

          {/* Cloud Sync Status */}
          <View style={styles.menuRow}>
            <Text style={styles.menuIcon}>☁️</Text>
            <View style={styles.toggleTextContainer}>
              <Text style={styles.toggleTitle}>Cloud Sync: Connected</Text>
              <Text style={styles.toggleSub}>Supabase real-time channel active</Text>
            </View>
            <View style={styles.statusDot} />
          </View>
        </View>

        {/* ============================================= */}
        {/* CARD 4: APP THEME & APPEARANCE                */}
        {/* ============================================= */}
        <View style={styles.card}>
          <Text style={styles.cardHeaderTitle}>APP THEME & APPEARANCE</Text>
          <Text style={styles.themeSectionDesc}>
            Choose your preferred color theme for high-contrast safety
          </Text>

          <View style={styles.themeCardsRow}>
            {/* Dark Theme Option */}
            <TouchableOpacity
              style={[
                styles.themeBox,
                selectedTheme === 'dark' && styles.themeBoxActiveDark,
              ]}
              onPress={() => handleSelectTheme('dark')}
              activeOpacity={0.8}
            >
              <Text style={styles.themeEmoji}>🌙</Text>
              <Text style={styles.themeBoxTitle}>Dark Theme</Text>
              <Text style={styles.themeBoxSub}>AMOLED Night</Text>
              {selectedTheme === 'dark' && (
                <View style={styles.activeCheckPill}>
                  <Text style={styles.activeCheckText}>✓ ACTIVE</Text>
                </View>
              )}
            </TouchableOpacity>

            {/* Light Theme Option */}
            <TouchableOpacity
              style={[
                styles.themeBox,
                selectedTheme === 'light' && styles.themeBoxActiveLight,
              ]}
              onPress={() => handleSelectTheme('light')}
              activeOpacity={0.8}
            >
              <Text style={styles.themeEmoji}>☀️</Text>
              <Text style={styles.themeBoxTitle}>Light Theme</Text>
              <Text style={styles.themeBoxSub}>Daylight White</Text>
              {selectedTheme === 'light' && (
                <View style={styles.activeCheckPill}>
                  <Text style={styles.activeCheckText}>✓ ACTIVE</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Help & Support Items */}
        <View style={styles.card}>
          <Text style={styles.cardHeaderTitle}>HELP & LEGAL</Text>

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => setHowWorksVisible(true)}
            activeOpacity={0.7}
          >
            <Text style={styles.menuIcon}>📖</Text>
            <Text style={styles.menuLabel}>How SOS Works</Text>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => setFaqVisible(true)}
            activeOpacity={0.7}
          >
            <Text style={styles.menuIcon}>❓</Text>
            <Text style={styles.menuLabel}>FAQ & Safety Questions</Text>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => setSupportVisible(true)}
            activeOpacity={0.7}
          >
            <Text style={styles.menuIcon}>📧</Text>
            <Text style={styles.menuLabel}>Contact Support & Helplines</Text>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => setPrivacyVisible(true)}
            activeOpacity={0.7}
          >
            <Text style={styles.menuIcon}>🔒</Text>
            <Text style={styles.menuLabel}>Privacy Policy</Text>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>
        </View>

        {/* Log Out Button */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.8}>
          <Text style={styles.logoutText}>LOG OUT</Text>
        </TouchableOpacity>

        <Text style={styles.versionText}>HASS Personal Safety Engine v1.0.0</Text>
        <Text style={styles.copyrightText}>© 2026 HASS. Created by AM</Text>
      </ScrollView>

      {/* Modals */}
      <EditProfileModal
        visible={editProfileVisible}
        onClose={() => setEditProfileVisible(false)}
        onSaved={(updated) => setProfile(updated)}
      />

      <MedicalIDModal
        visible={medicalIdVisible}
        onClose={() => setMedicalIdVisible(false)}
        onEditPress={() => setEditProfileVisible(true)}
      />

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

      <PrivacyPolicyModal
        visible={privacyVisible}
        onClose={() => setPrivacyVisible(false)}
      />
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
    paddingBottom: Spacing.xxxl,
  },
  card: {
    backgroundColor: '#131316',
    borderRadius: Radius.lg,
    padding: Spacing.base,
    borderWidth: 1,
    borderColor: '#262630',
    marginBottom: Spacing.lg,
  },
  protocolCard: {
    padding: 0,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  leftAccentBar: {
    width: 5,
    backgroundColor: '#DC2626',
  },
  protocolCardContent: {
    flex: 1,
    padding: Spacing.base,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  cardHeaderTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#9A9AA8',
    letterSpacing: 0.8,
    marginBottom: Spacing.sm,
    textTransform: 'uppercase',
  },
  editLink: {
    fontSize: 12,
    fontWeight: '800',
    color: '#E21E49',
    letterSpacing: 0.5,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.xs,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: Spacing.md,
  },
  avatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#1E1E24',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
    borderWidth: 1,
    borderColor: '#2E2E38',
  },
  avatarEmoji: {
    fontSize: 22,
  },
  profileTextContainer: {
    flex: 1,
  },
  profileName: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  profileSubtitle: {
    fontSize: 13,
    color: '#9A9AA8',
    marginTop: 2,
    fontWeight: '600',
  },
  chevron: {
    fontSize: 22,
    color: '#94A3B8',
    fontWeight: '300',
  },
  iceCard: {
    backgroundColor: '#1E1417',
    borderWidth: 1,
    borderColor: '#3F1A22',
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginTop: Spacing.md,
  },
  iceLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iceHeartIcon: {
    fontSize: 20,
    marginRight: 10,
  },
  iceTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#F87171',
  },
  iceSub: {
    fontSize: 12,
    color: '#FCA5A5',
    marginTop: 2,
    lineHeight: 16,
  },
  iceChevron: {
    fontSize: 22,
    color: '#F87171',
    fontWeight: '300',
    marginLeft: 6,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#262630',
  },
  menuIcon: {
    fontSize: 18,
    marginRight: Spacing.md,
    width: 24,
    textAlign: 'center',
  },
  menuLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#262630',
  },
  toggleIcon: {
    fontSize: 18,
    marginRight: Spacing.md,
    width: 24,
    textAlign: 'center',
  },
  toggleTextContainer: {
    flex: 1,
    paddingRight: Spacing.sm,
  },
  toggleTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  toggleSub: {
    fontSize: 12,
    color: '#9A9AA8',
    marginTop: 2,
    lineHeight: 16,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10B981',
  },
  logoutBtn: {
    height: 50,
    backgroundColor: '#1E1417',
    borderWidth: 1.5,
    borderColor: '#450A0A',
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
  },
  logoutText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#EF4444',
    letterSpacing: 0.8,
  },
  versionText: {
    textAlign: 'center',
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
    marginBottom: 4,
  },
  copyrightText: {
    textAlign: 'center',
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '700',
    letterSpacing: 0.4,
    marginBottom: Spacing.xl,
  },
  themeSectionDesc: {
    fontSize: 13,
    color: '#9A9AA8',
    marginBottom: Spacing.md,
  },
  themeCardsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  themeBox: {
    flex: 1,
    backgroundColor: '#1E1E24',
    borderRadius: Radius.md,
    padding: Spacing.base,
    borderWidth: 1.5,
    borderColor: '#2E2E38',
    alignItems: 'center',
  },
  themeBoxActiveDark: {
    borderColor: '#E21E49',
    backgroundColor: 'rgba(226, 30, 73, 0.08)',
  },
  themeBoxActiveLight: {
    borderColor: '#38BDF8',
    backgroundColor: 'rgba(56, 189, 248, 0.08)',
  },
  themeEmoji: {
    fontSize: 26,
    marginBottom: 6,
  },
  themeBoxTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  themeBoxSub: {
    fontSize: 11,
    color: '#9A9AA8',
    fontWeight: '600',
  },
  activeCheckPill: {
    marginTop: 8,
    backgroundColor: '#E21E49',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  activeCheckText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
});
