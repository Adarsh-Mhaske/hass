// =============================================
// HASS - Emergency Medical ID (I.C.E. Card) Modal
// First-responder view: Blood group, Parent phone, Address & ICE details
// =============================================

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  Linking,
  Image,
} from 'react-native';
import { Radius, Spacing } from '../theme';
import { profileService, UserSafetyProfile } from '../services/profileService';

interface Props {
  visible: boolean;
  onClose: () => void;
  onEditPress?: () => void;
}

export function MedicalIDModal({ visible, onClose, onEditPress }: Props) {
  const [profile, setProfile] = useState<UserSafetyProfile | null>(null);

  useEffect(() => {
    if (visible) {
      profileService.getProfile().then(setProfile);
    }
  }, [visible]);

  function handleCallParent() {
    if (profile?.parentPhone) {
      Linking.openURL(`tel:${profile.parentPhone}`);
    }
  }

  function handleCall112() {
    Linking.openURL('tel:112');
  }

  if (!profile) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Text style={styles.heartIcon}>❤️</Text>
              <View>
                <Text style={styles.headerTitle}>EMERGENCY MEDICAL ID</Text>
                <Text style={styles.headerSub}>In Case of Emergency (I.C.E.)</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeIcon}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
            {/* Notice Banner */}
            <View style={styles.noticeBanner}>
              <Text style={styles.noticeText}>
                ⚠️ This emergency card is intended for paramedics, doctors, and first-responders during an emergency.
              </Text>
            </View>

            {/* Profile Summary Card */}
            <View style={styles.profileCard}>
              <View style={styles.profileRow}>
                {profile.photoUri ? (
                  <Image source={{ uri: profile.photoUri }} style={styles.avatar} />
                ) : (
                  <View style={styles.avatarPlaceholder}>
                    <Text style={styles.avatarEmoji}>👤</Text>
                  </View>
                )}
                <View style={styles.profileInfo}>
                  <Text style={styles.userName}>{profile.name}</Text>
                  <Text style={styles.userPhone}>{profile.phone}</Text>
                  <View style={styles.bloodBadge}>
                    <Text style={styles.bloodBadgeText}>{profile.bloodGroup}</Text>
                  </View>
                </View>
              </View>
            </View>

            {/* I.C.E. Emergency Contact */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>PRIMARY I.C.E. CONTACT (PARENT / GUARDIAN)</Text>
              <View style={styles.iceRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.iceName}>Emergency Guardian</Text>
                  <Text style={styles.icePhone}>{profile.parentPhone}</Text>
                </View>
                <TouchableOpacity style={styles.callBtn} onPress={handleCallParent}>
                  <Text style={styles.callBtnText}>📞 CALL</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Residential Address */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>HOME / RESIDENTIAL ADDRESS</Text>
              <Text style={styles.addressText}>{profile.address || 'Address not provided'}</Text>
            </View>

            {/* National Emergency Services */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>NATIONAL EMERGENCY HELPLINE</Text>
              <View style={styles.iceRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.iceName}>All-India Police & Medical Response</Text>
                  <Text style={styles.icePhone}>Dial: 112</Text>
                </View>
                <TouchableOpacity
                  style={[styles.callBtn, { backgroundColor: '#DC2626' }]}
                  onPress={handleCall112}
                >
                  <Text style={styles.callBtnText}>🚨 112</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Edit Profile Action */}
            {onEditPress && (
              <TouchableOpacity
                style={styles.editActionBtn}
                onPress={() => {
                  onClose();
                  onEditPress();
                }}
              >
                <Text style={styles.editActionText}>✎ Edit Medical ID & Profile</Text>
              </TouchableOpacity>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    height: '88%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#7F1D1D',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.base,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  heartIcon: {
    fontSize: 22,
    marginRight: 10,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  headerSub: {
    fontSize: 12,
    color: '#FECACA',
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIcon: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  scroll: {
    padding: Spacing.lg,
  },
  noticeBanner: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: Radius.md,
    padding: Spacing.base,
    marginBottom: Spacing.lg,
  },
  noticeText: {
    fontSize: 12,
    color: '#991B1B',
    lineHeight: 18,
    fontWeight: '600',
  },
  profileCard: {
    backgroundColor: '#F9FAFB',
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: Spacing.base,
    marginBottom: Spacing.md,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    marginRight: Spacing.base,
  },
  avatarPlaceholder: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.base,
  },
  avatarEmoji: {
    fontSize: 28,
  },
  profileInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
  },
  userPhone: {
    fontSize: 14,
    color: '#4B5563',
    marginTop: 2,
  },
  bloodBadge: {
    backgroundColor: '#B71C1C',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
    alignSelf: 'flex-start',
    marginTop: 6,
  },
  bloodBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: Spacing.base,
    marginBottom: Spacing.md,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#6B7280',
    letterSpacing: 0.6,
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  iceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iceName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
  },
  icePhone: {
    fontSize: 14,
    color: '#4B5563',
    marginTop: 2,
  },
  callBtn: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Radius.md,
  },
  callBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  addressText: {
    fontSize: 14,
    color: '#1F2937',
    lineHeight: 20,
  },
  editActionBtn: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: Radius.md,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: Spacing.sm,
    marginBottom: Spacing.xxl,
  },
  editActionText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#334155',
  },
});
