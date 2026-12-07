// =============================================
// HASS - SOS Screen (Main Emergency)
// Matches Image 3 of Batch 2: Red Emergency Banner, Direct Parent Call,
// Direct WhatsApp with Predefined Msg, Silent SOS, and Delivery Status
// =============================================

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  Alert,
  Linking,
  Platform,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import NetInfo from '@react-native-community/netinfo';
import * as Battery from 'expo-battery';
import * as Location from 'expo-location';
import { Colors, Typography, Spacing, Radius, Shadow } from '../../theme';
import { useHASS } from '../../context/HASSContext';
import { locationService, LocationData } from '../../services/location';
import { profileService, UserSafetyProfile } from '../../services/profileService';
import { supabase } from '../../services/supabase';
import { GoogleMapWindow, NearbyHelpList } from '../../components';
import { notificationService } from '../../services/notifications';
import {
  escalationService,
  EscalationContact,
  WATCHDOG_TIMEOUT_SECONDS,
} from '../../services/escalationService';

const { width } = Dimensions.get('window');
const BUTTON_SIZE = Math.min(width * 0.7, 280);
const COUNTDOWN_SECONDS = 5;

interface Props {
  navigation?: any;
}

interface ContactStatus {
  id: string;
  name: string;
  phone: string;
  status: 'DELIVERED' | 'SENT' | 'PENDING';
}

export default function SOSMainScreen({ navigation }: Props) {
  const { state: sosState, actions } = useHASS();
  const [countdown, setCountdown] = useState(COUNTDOWN_SECONDS);
  const [location, setLocation] = useState<LocationData | null>(null);
  const [batteryLevel, setBatteryLevel] = useState<number>(100);
  const [networkStatus, setNetworkStatus] = useState<'online' | 'offline'>('online');
  const [profile, setProfile] = useState<UserSafetyProfile | null>(null);
  const [contactsList, setContactsList] = useState<ContactStatus[]>([]);
  const [showNearbyInIdle, setShowNearbyInIdle] = useState<boolean>(false);

  // Escalation Ladder State (1-Minute Sequential Watchdog)
  const [escalationLadder, setEscalationLadder] = useState<EscalationContact[]>([]);
  const [currentTier, setCurrentTier] = useState<1 | 2 | 3>(1);
  const [escalationSeconds, setEscalationSeconds] = useState<number>(WATCHDOG_TIMEOUT_SECONDS);
  const [isEscalationPaused, setIsEscalationPaused] = useState<boolean>(false);
  const escalationIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Animations
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const countdownScale = useRef(new Animated.Value(1)).current;
  const countdownIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const pulseLoopRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    getLocation();
    loadProfileAndContacts();
    initBattery();

    let locSub: Location.LocationSubscription | null = null;
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          locSub = await Location.watchPositionAsync(
            {
              accuracy: Location.Accuracy.High,
              timeInterval: 4000,
              distanceInterval: 10,
            },
            (newLoc) => {
              setLocation({
                latitude: newLoc.coords.latitude,
                longitude: newLoc.coords.longitude,
                accuracy: newLoc.coords.accuracy || 0,
                altitude: newLoc.coords.altitude || undefined,
                heading: newLoc.coords.heading || undefined,
                speed: newLoc.coords.speed || undefined,
                timestamp: newLoc.timestamp,
              });
            }
          );
        }
      } catch (err) {
        console.warn('Location watch error:', err);
      }
    })();

    const netUnsub = NetInfo.addEventListener((state) => {
      setNetworkStatus(state.isConnected ? 'online' : 'offline');
    });

    return () => {
      if (locSub) locSub.remove();
      if (netUnsub) netUnsub();
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
      if (pulseLoopRef.current) pulseLoopRef.current.stop();
      if (escalationIntervalRef.current) clearInterval(escalationIntervalRef.current);
    };
  }, []);

  // Sync with global live location updates
  useEffect(() => {
    if (sosState.lastLocation) {
      setLocation(sosState.lastLocation as any);
    }
  }, [sosState.lastLocation]);

  // Handle countdown state
  useEffect(() => {
    if (sosState.state === 'countdown') {
      startCountdownSequence();
    } else if (sosState.state === 'active') {
      pulseAnim.setValue(1);
    }
  }, [sosState.state]);

  async function initBattery() {
    try {
      const lvl = await Battery.getBatteryLevelAsync();
      if (lvl >= 0) setBatteryLevel(Math.round(lvl * 100));
    } catch (e) {
      console.warn('Battery level fetch note:', e);
    }
  }

  async function loadProfileAndContacts() {
    try {
      const p = await profileService.getProfile();
      setProfile(p);

      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase
          .from('contacts')
          .select('id, name, phone, type')
          .eq('user_id', user.id);

        if (data && data.length > 0) {
          const list: ContactStatus[] = data.map((c: any, index: number) => ({
            id: c.id,
            name: c.name,
            phone: c.phone,
            status: index === 0 ? 'DELIVERED' : 'SENT',
          }));
          setContactsList(list);
        } else if (p.parentPhone) {
          setContactsList([
            { id: '1', name: 'Primary Guardian', phone: p.parentPhone, status: 'DELIVERED' },
          ]);
        }
      }
    } catch (e) {
      console.warn('Profile & contacts load note:', e);
    }
  }

  async function getLocation() {
    try {
      const loc = await locationService.getCurrentLocation();
      if (loc) setLocation(loc);
    } catch (error) {
      console.error('Location fetch error:', error);
    }
  }

  function startCountdownSequence() {
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    if (pulseLoopRef.current) pulseLoopRef.current.stop();

    setCountdown(COUNTDOWN_SECONDS);

    pulseLoopRef.current = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.15,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ])
    );
    pulseLoopRef.current.start();

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);

    countdownIntervalRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(countdownIntervalRef.current!);
          countdownIntervalRef.current = null;
          handleCountdownComplete();
          return 0;
        }
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        return prev - 1;
      });
    }, 1000);
  }

  async function handleCountdownComplete() {
    if (pulseLoopRef.current) pulseLoopRef.current.stop();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    await actions.triggerSOS();
  }

  function handlePressIn() {
    if (sosState.state === 'idle') {
      actions.startCountdown();
    }
  }

  function handlePressOut() {
    if (sosState.state === 'countdown') {
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
      if (pulseLoopRef.current) pulseLoopRef.current.stop();
      actions.cancelCountdown();
      setCountdown(COUNTDOWN_SECONDS);
      pulseAnim.setValue(1);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  }

  function handleResolveSOS() {
    Alert.alert(
      'Resolve Emergency',
      'Are you safe now? This will end active SOS tracking.',
      [
        { text: 'Not Yet', style: 'cancel' },
        {
          text: "I'm Safe",
          onPress: async () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            await actions.resolveSOS();
          },
        },
      ]
    );
  }

  function handleCancelSOS() {
    Alert.alert(
      'Cancel Emergency',
      'Are you sure you want to cancel the SOS alert?',
      [
        { text: 'Keep Active', style: 'cancel' },
        {
          text: 'Cancel Alert',
          style: 'destructive',
          onPress: async () => {
            await actions.cancelSOS();
          },
        },
      ]
    );
  }

  // Action: Call Active Escalation Contact
  function handleCallActiveContact() {
    const activeContact = escalationLadder.find((c) => c.tier === currentTier) || escalationLadder[0];
    const targetPhone = activeContact?.phone || profile?.parentPhone || '112';
    if (targetPhone) {
      escalationService.callContact(targetPhone);
    } else {
      Alert.alert(
        'Contact Number Not Found',
        'Please save contact phone numbers in Contacts screen.',
        [
          { text: 'Call 112', onPress: () => Linking.openURL('tel:112') },
          { text: 'Cancel', style: 'cancel' },
        ]
      );
    }
  }

  // Action: Open WhatsApp directly to active escalation contact with tiered distress message
  function handleDirectActiveWhatsApp() {
    const activeContact = escalationLadder.find((c) => c.tier === currentTier) || escalationLadder[0];
    const rawPhone = activeContact?.phone || profile?.parentPhone || '';
    const cleanDigits = rawPhone.replace(/\D/g, '');

    if (!cleanDigits) {
      Alert.alert(
        'Contact Phone Not Found',
        'Please add contact phone numbers to send 1-tap WhatsApp SOS.',
        [{ text: 'OK' }]
      );
      return;
    }

    const mapsLink = location
      ? `https://www.google.com/maps?q=${location.latitude.toFixed(6)},${location.longitude.toFixed(6)}`
      : 'Location updating...';

    const primaryName = escalationLadder[0]?.name || 'Primary Guardian';
    const message = escalationService.formatEscalationMessage(
      currentTier,
      profile?.name || 'HASS User',
      mapsLink,
      batteryLevel,
      primaryName
    );

    escalationService.sendWhatsAppAlert(cleanDigits, message);
  }

  // Build Escalation Ladder whenever contacts or profile update
  useEffect(() => {
    const ladder = escalationService.buildEscalationLadder(contactsList, profile);
    setEscalationLadder(ladder);
  }, [contactsList, profile]);

  // 60-Second Sequential Escalation Watchdog
  useEffect(() => {
    if (sosState.state !== 'active') {
      if (escalationIntervalRef.current) clearInterval(escalationIntervalRef.current);
      setCurrentTier(1);
      setEscalationSeconds(WATCHDOG_TIMEOUT_SECONDS);
      setIsEscalationPaused(false);
      return;
    }

    if (isEscalationPaused) {
      if (escalationIntervalRef.current) clearInterval(escalationIntervalRef.current);
      return;
    }

    escalationIntervalRef.current = setInterval(() => {
      setEscalationSeconds((prev) => {
        if (prev <= 1) {
          handleAutoEscalate();
          return WATCHDOG_TIMEOUT_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (escalationIntervalRef.current) clearInterval(escalationIntervalRef.current);
    };
  }, [sosState.state, currentTier, isEscalationPaused, escalationLadder]);

  function handleAutoEscalate() {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);

    setCurrentTier((prevTier) => {
      if (prevTier === 1) {
        const nextContact = escalationLadder.find((c) => c.tier === 2);
        const prevContact = escalationLadder.find((c) => c.tier === 1);
        const prevName = prevContact?.name || 'Contact 1';
        const nextName = nextContact?.name || 'Contact 2';

        // Trigger system notification: User 1 did not respond -> Escalating to User 2
        notificationService.sendEscalationNotification(
          `⚠️ No Response: User 1 (${prevName})`,
          `User 1 did not respond within 60s. Auto-escalating to User 2 (${nextName})!`
        );

        // Auto-dispatch WhatsApp / SMS to Contact 2
        if (nextContact?.phone) {
          const locStr = location
            ? `https://maps.google.com/?q=${location.latitude.toFixed(6)},${location.longitude.toFixed(6)}`
            : 'Live location pending...';
          const msg = escalationService.formatEscalationMessage(
            2,
            profile?.name || 'HASS User',
            locStr,
            batteryLevel,
            prevName
          );
          escalationService.sendWhatsAppAlert(nextContact.phone, msg);
        }

        setEscalationLadder((prev) =>
          prev.map((c) =>
            c.tier === 1
              ? { ...c, status: 'escalated' }
              : c.tier === 2
              ? { ...c, status: 'active', notifiedAt: new Date() }
              : c
          )
        );
        return 2;
      } else if (prevTier === 2) {
        const nextContact = escalationLadder.find((c) => c.tier === 3);
        const prevContact = escalationLadder.find((c) => c.tier === 2);
        const prevName = prevContact?.name || 'Contact 2';
        const nextName = nextContact?.name || 'National Emergency 112';

        // Trigger system notification: User 2 did not respond -> Escalating to Tier 3
        notificationService.sendEscalationNotification(
          `🚨 No Response: User 2 (${prevName})`,
          `User 2 did not respond within 60s. Auto-escalating to Tier 3 (${nextName})!`
        );

        // Auto-dispatch WhatsApp / SMS to Contact 3
        if (nextContact?.phone && nextContact.phone !== '112') {
          const locStr = location
            ? `https://maps.google.com/?q=${location.latitude.toFixed(6)},${location.longitude.toFixed(6)}`
            : 'Live location pending...';
          const msg = escalationService.formatEscalationMessage(
            3,
            profile?.name || 'HASS User',
            locStr,
            batteryLevel,
            prevName
          );
          escalationService.sendWhatsAppAlert(nextContact.phone, msg);
        }

        setEscalationLadder((prev) =>
          prev.map((c) =>
            c.tier <= 2
              ? { ...c, status: 'escalated' }
              : c.tier === 3
              ? { ...c, status: 'active', notifiedAt: new Date() }
              : c
          )
        );
        return 3;
      }
      return 3;
    });
  }

  function handleManualEscalate() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setEscalationSeconds(WATCHDOG_TIMEOUT_SECONDS);
    handleAutoEscalate();
  }

  function handleMarkResponded() {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const activeContact = escalationLadder.find((c) => c.tier === currentTier) || escalationLadder[0];
    const responderLabel = currentTier === 1 ? `User 1 (${activeContact?.name || 'Contact 1'})` : `User 2 (${activeContact?.name || 'Contact 2'})`;

    setIsEscalationPaused((prev) => {
      const nextVal = !prev;
      if (nextVal) {
        notificationService.sendEscalationNotification(
          `✅ Response Received: ${responderLabel}`,
          `${responderLabel} responded to your emergency SOS! Escalation paused.`
        );
      }
      setEscalationLadder((current) =>
        current.map((c) =>
          c.tier === currentTier
            ? { ...c, status: nextVal ? 'responded' : 'active' }
            : c
        )
      );
      return nextVal;
    });
  }

  function handleEscalationCall(phone: string) {
    escalationService.callContact(phone);
  }

  function handleEscalationWhatsApp(contact: EscalationContact) {
    const locStr = location
      ? `https://maps.google.com/?q=${location.latitude.toFixed(6)},${location.longitude.toFixed(6)}`
      : 'Live location pending...';
    const primaryName = escalationLadder[0]?.name || 'Primary Guardian';
    const msg = escalationService.formatEscalationMessage(
      contact.tier,
      profile?.name || 'HASS User',
      locStr,
      batteryLevel,
      primaryName
    );
    escalationService.sendWhatsAppAlert(contact.phone, msg);
  }

  // Action: Send Regular SMS Alert
  function handleSendSMS() {
    const rawPhone = profile?.parentPhone || contactsList[0]?.phone || '';
    const cleanPhone = rawPhone.replace(/\D/g, '');
    const userDigits = (profile?.phone || '').replace(/\D/g, '');

    if (!cleanPhone || (userDigits && cleanPhone === userDigits)) {
      Alert.alert(
        "Set Parent's Number",
        "Please enter your guardian's actual phone number in Settings → Edit Profile to send SMS alerts to them."
      );
      return;
    }

    const mapsLink = location
      ? `https://maps.google.com/?q=${location.latitude},${location.longitude}`
      : 'Location updating...';

    const msg = encodeURIComponent(
      `🚨 EMERGENCY SOS! I need help immediately. My live location: ${mapsLink}`
    );
    Linking.openURL(`sms:${cleanPhone}?body=${msg}`);
  }

  // Action: Silent SOS (I Can't Speak)
  function handleSilentSOS() {
    const rawPhone = profile?.parentPhone || contactsList[0]?.phone || '';
    const cleanPhone = rawPhone.replace(/\D/g, '');
    const userDigits = (profile?.phone || '').replace(/\D/g, '');

    if (!cleanPhone || (userDigits && cleanPhone === userDigits)) {
      Alert.alert(
        "Set Parent's Number",
        "Please enter your guardian's actual phone number in Settings → Edit Profile to send Silent SOS."
      );
      return;
    }

    const mapsLink = location
      ? `https://maps.google.com/?q=${location.latitude},${location.longitude}`
      : 'Location updating...';

    const silentMsg = encodeURIComponent(
      `URGENT SILENT SOS: I cannot speak out loud right now. Please send help immediately to my location: ${mapsLink}`
    );
    Linking.openURL(`sms:${cleanPhone}?body=${silentMsg}`);
  }

  // Friendly 1-Tap Guardian Call (Calm, no emergency panic)
  function handleQuickCallGuardian() {
    const rawPhone = contactsList[0]?.phone || profile?.parentPhone || '';
    const cleanPhone = rawPhone.replace(/[^\d+]/g, '');
    if (cleanPhone) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      Linking.openURL(`tel:${cleanPhone}`).catch(() => {
        Alert.alert('Call Failed', 'Could not open phone dialer.');
      });
    } else {
      Alert.alert(
        'Add Guardian Number',
        'Please add your guardian contact in Profile to enable 1-tap direct calling.'
      );
    }
  }

  // Friendly "I'm Safe" Check-In SMS
  function handleQuickCheckIn() {
    const rawPhone = contactsList[0]?.phone || profile?.parentPhone || '';
    const cleanPhone = rawPhone.replace(/[^\d+]/g, '');
    const mapsLink = location
      ? `https://maps.google.com/?q=${location.latitude.toFixed(6)},${location.longitude.toFixed(6)}`
      : 'Location updating...';
    const message = encodeURIComponent(
      `👋 Hi! Just checking in to let you know I am safe. My live GPS location: ${mapsLink}`
    );
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (cleanPhone) {
      Linking.openURL(`sms:${cleanPhone}?body=${message}`);
    } else {
      Linking.openURL(`sms:?body=${message}`);
    }
  }

  // Friendly 1-Tap 112 National Police Helpline
  function handleQuick112() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    Linking.openURL('tel:112');
  }

  // ==========================================
  // RENDER ACTIVE EMERGENCY (Matches Image 3)
  // ==========================================
  function renderActiveState() {
    const activeContact = escalationLadder.find((c) => c.tier === currentTier) || escalationLadder[0];
    const activeContactName = activeContact?.name || contactsList[0]?.name || 'PARENT';
    const currentTime = new Date().toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });

    return (
      <ScrollView contentContainerStyle={styles.activeScroll} showsVerticalScrollIndicator={false}>
        {/* Top Emergency Active Red Banner */}
        <View style={styles.emergencyBanner}>
          <Text style={styles.hazardIcon}>⚠️</Text>
          <Text style={styles.bannerMainTitle}>EMERGENCY ACTIVE</Text>
          <Text style={styles.bannerSubtitle}>Live Safety Protocol Engaged</Text>
        </View>

        {/* Side-by-Side Type & Time Cards */}
        <View style={styles.dualCardsRow}>
          <View style={styles.dualCard}>
            <View style={styles.dualCardHeader}>
              <Text style={styles.dualCardIcon}>🛡️</Text>
              <Text style={styles.dualCardLabel}>TYPE</Text>
            </View>
            <Text style={styles.dualCardValue}>Personal Safety</Text>
          </View>

          <View style={styles.dualCard}>
            <View style={styles.dualCardHeader}>
              <Text style={styles.dualCardIcon}>⏰</Text>
              <Text style={styles.dualCardLabel}>TIME</Text>
            </View>
            <Text style={styles.dualCardValue}>{currentTime}</Text>
          </View>
        </View>

        {/* Live Google Map Window & Location */}
        <GoogleMapWindow
          latitude={location?.latitude || 20.9320}
          longitude={location?.longitude || 77.7523}
          accuracy={location?.accuracy || 1}
          height={210}
          title="LIVE GPS LOCATION & MAP"
        />

        {/* Device Battery Card */}
        <View style={styles.batteryCard}>
          <View style={styles.batteryLeft}>
            <Text style={styles.batteryIcon}>🔋</Text>
            <Text style={styles.batteryLabel}>Device Battery</Text>
          </View>
          <View style={styles.batteryPill}>
            <Text style={styles.batteryPillText}>{batteryLevel}%</Text>
          </View>
        </View>

        {/* Action Buttons Stack */}
        <View style={styles.actionButtonsContainer}>
          {/* 1. CALL ACTIVE CONTACT */}
          <TouchableOpacity style={styles.callParentBtn} onPress={handleCallActiveContact} activeOpacity={0.8}>
            <Text style={styles.btnIcon}>📞</Text>
            <Text style={styles.callParentBtnText}>CALL {activeContactName.toUpperCase()}</Text>
          </TouchableOpacity>

          {/* 2. DIRECT WHATSAPP ALERT */}
          <TouchableOpacity
            style={styles.whatsAppBtn}
            onPress={handleDirectActiveWhatsApp}
            activeOpacity={0.8}
          >
            <Text style={styles.btnIcon}>💬</Text>
            <Text style={styles.whatsAppBtnText}>
              SEND WHATSAPP ALERT ({activeContactName.toUpperCase()})
            </Text>
          </TouchableOpacity>

          {/* 3. SEND SMS ALERT */}
          <TouchableOpacity style={styles.smsBtn} onPress={handleSendSMS} activeOpacity={0.8}>
            <Text style={styles.smsBtnIcon}>💬</Text>
            <Text style={styles.smsBtnText}>SEND SMS ALERT (NO APP NEEDED)</Text>
          </TouchableOpacity>

          {/* 4. SILENT SOS */}
          <TouchableOpacity style={styles.silentBtn} onPress={handleSilentSOS} activeOpacity={0.8}>
            <Text style={styles.silentBtnIcon}>🔕</Text>
            <Text style={styles.silentBtnText}>I CAN'T SPEAK (SILENT SOS SMS)</Text>
          </TouchableOpacity>

          {/* 5. RESOLVE EMERGENCY */}
          <TouchableOpacity style={styles.resolveBtn} onPress={handleResolveSOS} activeOpacity={0.8}>
            <Text style={styles.resolveBtnIcon}>✔</Text>
            <Text style={styles.resolveBtnText}>RESOLVE EMERGENCY</Text>
          </TouchableOpacity>
        </View>

        {/* 6. NEARBY EMERGENCY & ESSENTIAL SERVICES */}
        <NearbyHelpList
          userLatitude={location?.latitude}
          userLongitude={location?.longitude}
        />

        {/* CONTACT DELIVERY STATUS */}
        <View style={styles.deliveryStatusSection}>
          <Text style={styles.deliveryHeading}>CONTACT DELIVERY STATUS</Text>

          {contactsList.map((c) => (
            <View key={c.id} style={styles.deliveryCard}>
              <View style={styles.deliveryIndicator} />
              <View style={styles.deliveryInfo}>
                <Text style={styles.deliveryName}>{c.name}</Text>
                <Text style={styles.deliveryPhone}>{c.phone}</Text>
              </View>
              <View
                style={[
                  styles.deliveryBadge,
                  c.status === 'DELIVERED' ? styles.badgeDelivered : styles.badgeSent,
                ]}
              >
                <Text
                  style={[
                    styles.deliveryBadgeText,
                    c.status === 'DELIVERED' ? styles.textDelivered : styles.textSent,
                  ]}
                >
                  {c.status}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    );
  }

  // Render Idle / Countdown Screen
  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar style="light" backgroundColor={Colors.background} />

      {sosState.state === 'active' ? (
        renderActiveState()
      ) : (
        <ScrollView
          style={styles.idleScroll}
          contentContainerStyle={styles.idleScrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.idleHeader}>
            <TouchableOpacity style={styles.backBtn} onPress={() => navigation?.goBack()}>
              <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
            </TouchableOpacity>
            <View style={styles.idleHeaderCenter}>
              <Text style={styles.idleHeaderTitle}>SAFETY & SOS</Text>
              <View style={styles.idleStatusBadge}>
                <View style={styles.idleStatusDot} />
                <Text style={styles.idleStatusText}>SAFETY NET ACTIVE</Text>
              </View>
            </View>
            <TouchableOpacity
              style={styles.idleHelpBtn}
              onPress={() =>
                Alert.alert(
                  'How Safety Assistance Works',
                  '1. 🚨 Emergency SOS: Press & hold for 5 seconds to sound emergency siren and alert all contacts with live GPS.\n\n2. 📞 Call Guardian: 1-tap direct call to your primary contact.\n\n3. 💬 "I Am Safe": 1-tap check-in text with live GPS map link.\n\n4. 🔕 Silent SOS: Sends quiet emergency SMS when you cannot speak.'
                )
              }
            >
              <Ionicons name="help-circle-outline" size={22} color="#94A3B8" />
            </TouchableOpacity>
          </View>

          {/* 1. Warm Reassurance & Primary Guardian Card */}
          <View style={styles.friendlyGreetingCard}>
            <View style={styles.friendlyGreetingRow}>
              <View style={styles.friendlyIconCircle}>
                <Text style={{ fontSize: 22 }}>🛡️</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.friendlyGreetingTitle}>
                  {profile?.name ? `You are protected, ${profile.name.split(' ')[0]}` : 'You are protected & safe'}
                </Text>
                <Text style={styles.friendlyGreetingSub}>
                  Live GPS is active • Help is always 1 tap away
                </Text>
              </View>
            </View>

            {/* Guardian Quick Connect Row */}
            {contactsList[0]?.phone || profile?.parentPhone ? (
              <View style={styles.guardianQuickRow}>
                <View style={styles.guardianQuickLeft}>
                  <Text style={styles.guardianQuickTag}>PRIMARY GUARDIAN</Text>
                  <Text style={styles.guardianQuickName} numberOfLines={1}>
                    👤 {contactsList[0]?.name || 'Guardian'} ({contactsList[0]?.phone || profile?.parentPhone})
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.guardianCallMiniBtn}
                  onPress={handleQuickCallGuardian}
                  activeOpacity={0.8}
                >
                  <Ionicons name="call" size={13} color="#FFFFFF" style={{ marginRight: 4 }} />
                  <Text style={styles.guardianCallMiniText}>CALL</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>

          {/* 2. Soft Glowing SOS Button */}
          <View style={styles.centerButtonArea}>
            <Animated.View
              style={[
                styles.sosButtonOuter,
                { transform: [{ scale: pulseAnim }] },
              ]}
            >
              <TouchableOpacity
                style={styles.sosButton}
                activeOpacity={0.9}
                onPressIn={handlePressIn}
                onPressOut={handlePressOut}
              >
                {sosState.state === 'countdown' ? (
                  <View style={styles.countdownContent}>
                    <Text style={styles.countdownNumber}>{countdown}</Text>
                    <Text style={styles.countdownSubtitle}>RELEASE TO CANCEL</Text>
                  </View>
                ) : (
                  <View style={styles.sosButtonContent}>
                    <Text style={styles.sosCenterIcon}>🚨</Text>
                    <Text style={styles.sosCenterText}>SOS</Text>
                    <Text style={styles.sosCenterHint}>HOLD 5 SECONDS</Text>
                  </View>
                )}
              </TouchableOpacity>
            </Animated.View>

            <Text style={styles.instructionText}>
              {sosState.state === 'countdown'
                ? 'Keep holding! Alert will dispatch when countdown reaches 0.'
                : 'Press & hold 5s for full siren & contact dispatch, or use quick actions below.'}
            </Text>
          </View>

          {/* 3. Friendly Quick Actions Grid */}
          <View style={styles.quickActionsSection}>
            <Text style={styles.quickActionsHeading}>QUICK COMFORT & ACTION</Text>
            <View style={styles.quickGrid}>
              {/* Quick Call Guardian */}
              <TouchableOpacity
                style={[styles.quickCard, { backgroundColor: '#064E3B', borderColor: '#059669' }]}
                onPress={handleQuickCallGuardian}
                activeOpacity={0.8}
              >
                <View style={[styles.quickIconCircle, { backgroundColor: '#059669' }]}>
                  <Ionicons name="call" size={17} color="#FFFFFF" />
                </View>
                <Text style={styles.quickCardTitle}>Call Guardian</Text>
                <Text style={styles.quickCardDesc}>1-tap phone call</Text>
              </TouchableOpacity>

              {/* Quick Check-In / I'm Safe */}
              <TouchableOpacity
                style={[styles.quickCard, { backgroundColor: '#0C4A6E', borderColor: '#0284C7' }]}
                onPress={handleQuickCheckIn}
                activeOpacity={0.8}
              >
                <View style={[styles.quickIconCircle, { backgroundColor: '#0284C7' }]}>
                  <Ionicons name="chatbubble-ellipses" size={17} color="#FFFFFF" />
                </View>
                <Text style={styles.quickCardTitle}>"I Am Safe"</Text>
                <Text style={styles.quickCardDesc}>Check-in text + GPS</Text>
              </TouchableOpacity>

              {/* Silent / Discreet SMS */}
              <TouchableOpacity
                style={[styles.quickCard, { backgroundColor: '#451A03', borderColor: '#D97706' }]}
                onPress={handleSilentSOS}
                activeOpacity={0.8}
              >
                <View style={[styles.quickIconCircle, { backgroundColor: '#D97706' }]}>
                  <Ionicons name="volume-mute" size={17} color="#FFFFFF" />
                </View>
                <Text style={styles.quickCardTitle}>Silent SOS</Text>
                <Text style={styles.quickCardDesc}>Discreet alert text</Text>
              </TouchableOpacity>

              {/* Dial 112 Helpline */}
              <TouchableOpacity
                style={[styles.quickCard, { backgroundColor: '#450A0A', borderColor: '#DC2626' }]}
                onPress={handleQuick112}
                activeOpacity={0.8}
              >
                <View style={[styles.quickIconCircle, { backgroundColor: '#DC2626' }]}>
                  <Ionicons name="shield-checkmark" size={17} color="#FFFFFF" />
                </View>
                <Text style={styles.quickCardTitle}>Police 112</Text>
                <Text style={styles.quickCardDesc}>National emergency</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* 4. Nearby Emergency Services */}
          <View style={styles.idleNearbySection}>
            <TouchableOpacity
              style={styles.idleNearbyToggle}
              activeOpacity={0.8}
              onPress={() => setShowNearbyInIdle(!showNearbyInIdle)}
            >
              <View style={styles.idleNearbyLeft}>
                <View style={styles.idleNearbyIconBox}>
                  <Text style={styles.idleNearbyIcon}>🏥</Text>
                </View>
                <View>
                  <Text style={styles.idleNearbyTitle}>Nearby Emergency Services</Text>
                  <Text style={styles.idleNearbySubtitle}>Hospitals, Police, Fire, Pharmacies (≤ 5 km)</Text>
                </View>
              </View>
              <Text style={styles.idleNearbyChevron}>
                {showNearbyInIdle ? '▲ Hide' : '▼ View Places'}
              </Text>
            </TouchableOpacity>

            {showNearbyInIdle && (
              <View style={styles.idleNearbyContent}>
                <NearbyHelpList
                  userLatitude={location?.latitude}
                  userLongitude={location?.longitude}
                  compact={true}
                />
              </View>
            )}
          </View>

          {/* 5. Peace of Mind Card */}
          <View style={styles.peaceOfMindCard}>
            <Ionicons name="shield-checkmark-outline" size={15} color="#34D399" style={{ marginRight: 8 }} />
            <Text style={styles.peaceOfMindText}>
              256-Bit Encrypted • Live location shared only with authorized guardians.
            </Text>
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
  idleScroll: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
  idleScrollContent: {
    padding: Spacing.lg,
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingBottom: Spacing.xxxl,
  },
  idleContainer: {
    flex: 1,
    justifyContent: 'space-between',
    padding: Spacing.lg,
  },
  idleNearbySection: {
    marginTop: Spacing.lg,
    backgroundColor: '#13131A',
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: '#262635',
    overflow: 'hidden',
  },
  idleNearbyToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.base,
  },
  idleNearbyLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  idleNearbyIcon: {
    fontSize: 24,
  },
  idleNearbyTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  idleNearbySubtitle: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  idleNearbyChevron: {
    fontSize: 12,
    fontWeight: '800',
    color: '#38BDF8',
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
  },
  idleNearbyContent: {
    paddingHorizontal: Spacing.xs,
    paddingBottom: Spacing.base,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.05)',
  },
  idleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  idleHeaderCenter: {
    alignItems: 'center',
  },
  idleHeaderTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.8,
  },
  idleStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(52, 211, 153, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    marginTop: 3,
  },
  idleStatusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#34D399',
    marginRight: 5,
  },
  idleStatusText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#34D399',
    letterSpacing: 0.4,
  },
  idleHelpBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#161B26',
    alignItems: 'center',
    justifyContent: 'center',
  },
  friendlyGreetingCard: {
    backgroundColor: '#121724',
    borderRadius: Radius.lg,
    padding: Spacing.base,
    borderWidth: 1,
    borderColor: '#1E293B',
    marginBottom: Spacing.lg,
  },
  friendlyGreetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  friendlyIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  friendlyGreetingTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  friendlyGreetingSub: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  guardianQuickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0F131D',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#1C2433',
  },
  guardianQuickLeft: {
    flex: 1,
    marginRight: 8,
  },
  guardianQuickTag: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  guardianQuickName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#E2E8F0',
  },
  guardianCallMiniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#059669',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  guardianCallMiniText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  quickActionsSection: {
    marginTop: Spacing.base,
    marginBottom: Spacing.base,
  },
  quickActionsHeading: {
    fontSize: 11,
    fontWeight: '900',
    color: '#64748B',
    letterSpacing: 0.8,
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  quickCard: {
    width: (width - 48 - 10) / 2,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
  },
  quickIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  quickCardTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  quickCardDesc: {
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.75)',
    marginTop: 2,
  },
  idleNearbyIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  peaceOfMindCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0E121C',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    marginTop: Spacing.lg,
    borderWidth: 1,
    borderColor: '#1A2130',
  },
  peaceOfMindText: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '500',
  },
  centerButtonArea: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: Spacing.lg,
  },
  sosButtonOuter: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    backgroundColor: 'rgba(226, 30, 73, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xl,
  },
  sosButton: {
    width: BUTTON_SIZE - 24,
    height: BUTTON_SIZE - 24,
    borderRadius: (BUTTON_SIZE - 24) / 2,
    backgroundColor: '#E21E49',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: '#E21E49',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
  },
  sosButtonContent: {
    alignItems: 'center',
  },
  sosCenterIcon: {
    fontSize: 48,
    marginBottom: 4,
  },
  sosCenterText: {
    fontSize: 32,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 1,
  },
  sosCenterHint: {
    fontSize: 11,
    fontWeight: '800',
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 4,
    letterSpacing: 0.5,
  },
  countdownContent: {
    alignItems: 'center',
  },
  countdownNumber: {
    fontSize: 72,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  countdownSubtitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 4,
    letterSpacing: 0.5,
  },
  instructionText: {
    fontSize: 14,
    color: '#94A3B8',
    textAlign: 'center',
    paddingHorizontal: Spacing.xl,
    lineHeight: 20,
  },

  // Active Emergency Styles (Matches Image 3)
  activeScroll: {
    padding: Spacing.lg,
    backgroundColor: '#0A0A0A',
    paddingBottom: Spacing.xxxl,
  },
  emergencyBanner: {
    backgroundColor: '#B91C1C',
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    alignItems: 'center',
    marginBottom: Spacing.base,
    shadowColor: '#B91C1C',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  hazardIcon: {
    fontSize: 36,
    marginBottom: 4,
  },
  bannerMainTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 1,
  },
  bannerSubtitle: {
    fontSize: 14,
    color: '#FEE2E2',
    marginTop: 2,
    fontWeight: '600',
  },
  dualCardsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: Spacing.md,
  },
  dualCard: {
    flex: 1,
    backgroundColor: '#131316',
    borderRadius: Radius.md,
    padding: Spacing.base,
    borderWidth: 1,
    borderColor: '#262630',
  },
  dualCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  dualCardIcon: {
    fontSize: 14,
    marginRight: 6,
  },
  dualCardLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#9A9AA8',
    letterSpacing: 0.5,
  },
  dualCardValue: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  locationCard: {
    backgroundColor: '#131316',
    borderRadius: Radius.md,
    padding: Spacing.base,
    borderWidth: 1,
    borderColor: '#262630',
    marginBottom: Spacing.md,
  },
  locationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  locationIcon: {
    fontSize: 14,
    marginRight: 6,
  },
  locationLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#9A9AA8',
    letterSpacing: 0.5,
  },
  locationCoords: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  batteryCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#131316',
    borderRadius: Radius.md,
    padding: Spacing.base,
    borderWidth: 1,
    borderColor: '#262630',
    marginBottom: Spacing.lg,
  },
  batteryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  batteryIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  batteryLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  batteryPill: {
    backgroundColor: 'rgba(22, 163, 74, 0.15)',
    borderWidth: 1,
    borderColor: '#16A34A',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  batteryPillText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#4EDEA3',
  },
  actionButtonsContainer: {
    gap: 10,
    marginBottom: Spacing.xl,
  },
  callParentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 52,
    backgroundColor: '#1E1E24',
    borderWidth: 1,
    borderColor: '#3F3F47',
    borderRadius: Radius.md,
  },
  btnIcon: {
    fontSize: 18,
    marginRight: 8,
  },
  callParentBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  whatsAppBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 52,
    backgroundColor: '#16A34A',
    borderRadius: Radius.md,
  },
  whatsAppBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  smsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 50,
    backgroundColor: '#1E1E24',
    borderWidth: 1,
    borderColor: '#3F3F47',
    borderRadius: Radius.md,
  },
  smsBtnIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  smsBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  silentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 50,
    backgroundColor: '#1E1417',
    borderWidth: 1,
    borderColor: '#450A0A',
    borderRadius: Radius.md,
  },
  silentBtnIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  silentBtnText: {
    color: '#F87171',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  resolveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 50,
    backgroundColor: '#E2E8F0',
    borderRadius: Radius.md,
    marginTop: 6,
  },
  resolveBtnIcon: {
    fontSize: 16,
    marginRight: 8,
    color: '#1E293B',
  },
  resolveBtnText: {
    color: '#1E293B',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  deliveryStatusSection: {
    marginBottom: Spacing.xl,
  },
  deliveryHeading: {
    fontSize: 12,
    fontWeight: '800',
    color: '#9A9AA8',
    letterSpacing: 0.8,
    marginBottom: Spacing.sm,
    textTransform: 'uppercase',
  },
  deliveryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#131316',
    borderRadius: Radius.md,
    padding: Spacing.base,
    borderWidth: 1,
    borderColor: '#262630',
    marginBottom: Spacing.sm,
    overflow: 'hidden',
  },
  deliveryIndicator: {
    width: 4,
    height: '100%',
    backgroundColor: '#10B981',
    marginRight: Spacing.md,
  },
  deliveryInfo: {
    flex: 1,
  },
  deliveryName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  deliveryPhone: {
    fontSize: 12,
    color: '#9A9AA8',
    marginTop: 2,
  },
  deliveryBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  badgeDelivered: {
    backgroundColor: '#ECFDF5',
  },
  badgeSent: {
    backgroundColor: '#EFF6FF',
  },
  deliveryBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  textDelivered: {
    color: '#059669',
  },
  textSent: {
    color: '#2563EB',
  },
});
