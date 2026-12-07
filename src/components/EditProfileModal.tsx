// =============================================
// HASS - Edit Safety Profile & ICE Info Modal
// Matches Image 1 from Batch 2 with Parent Phone, Address, Blood Group & Photo
// =============================================

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Radius, Spacing } from '../theme';
import { profileService, UserSafetyProfile } from '../services/profileService';

interface Props {
  visible: boolean;
  onClose: () => void;
  onSaved?: (updated: UserSafetyProfile) => void;
}

const BLOOD_GROUPS = [
  'O+ POSITIVE',
  'O- NEGATIVE',
  'A+ POSITIVE',
  'A- NEGATIVE',
  'B+ POSITIVE',
  'B- NEGATIVE',
  'AB+ POSITIVE',
  'AB- NEGATIVE',
];

export function EditProfileModal({ visible, onClose, onSaved }: Props) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [bloodGroup, setBloodGroup] = useState('O+ POSITIVE');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      loadProfileData();
    }
  }, [visible]);

  async function loadProfileData() {
    const data = await profileService.getProfile();
    setName(data.name || '');
    setPhone(data.phone || '');
    setParentPhone(data.parentPhone || '');
    setEmail(data.email || '');
    setAddress(data.address || '');
    setBloodGroup(data.bloodGroup || 'O+ POSITIVE');
    setPhotoUri(data.photoUri);
  }

  async function handlePickPhoto() {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Camera roll permission is required to select a profile photo.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setPhotoUri(result.assets[0].uri);
      }
    } catch (err) {
      console.warn('Image picker error:', err);
    }
  }

  async function handleSave() {
    if (!name.trim()) {
      Alert.alert('Required Field', 'Please enter your Full Name.');
      return;
    }
    if (!phone.trim()) {
      Alert.alert('Required Field', 'Please enter your Phone Number.');
      return;
    }
    if (!parentPhone.trim()) {
      Alert.alert('Required Field', 'Please enter Parent / Emergency Contact Phone Number.');
      return;
    }

    setSaving(true);
    try {
      const updated = await profileService.saveProfile({
        name: name.trim(),
        phone: phone.trim(),
        parentPhone: parentPhone.trim(),
        email: email.trim(),
        address: address.trim(),
        bloodGroup,
        photoUri,
      });

      Alert.alert('Saved', 'Your Safety Profile and ICE information has been updated.');
      if (onSaved) onSaved(updated);
      onClose();
    } catch (err) {
      Alert.alert('Error', 'Failed to save profile. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Edit Safety Profile & ICE Info</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeIcon}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
            {/* Profile Photo Picker */}
            <View style={styles.photoRow}>
              <TouchableOpacity style={styles.photoContainer} onPress={handlePickPhoto}>
                {photoUri ? (
                  <Image source={{ uri: photoUri }} style={styles.photo} />
                ) : (
                  <View style={styles.photoPlaceholder}>
                    <Text style={styles.photoPlaceholderText}>📷</Text>
                  </View>
                )}
                <View style={styles.editBadge}>
                  <Text style={styles.editBadgeText}>✎</Text>
                </View>
              </TouchableOpacity>
              <View style={styles.photoInfo}>
                <Text style={styles.photoLabel}>Profile Photo</Text>
                <TouchableOpacity onPress={handlePickPhoto}>
                  <Text style={styles.photoChangeText}>Tap to change photo</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* FULL NAME */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>FULL NAME *</Text>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder="Enter your full name"
                placeholderTextColor="#9CA3AF"
              />
            </View>

            {/* PHONE NUMBER */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>YOUR PHONE NUMBER *</Text>
              <TextInput
                style={styles.input}
                value={phone}
                onChangeText={setPhone}
                placeholder="+91 XXXXX XXXXX"
                placeholderTextColor="#9CA3AF"
                keyboardType="phone-pad"
              />
            </View>

            {/* PARENT PHONE NUMBER */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>PARENT PHONE NUMBER * (EMERGENCY CALL / WHATSAPP)</Text>
              <TextInput
                style={styles.input}
                value={parentPhone}
                onChangeText={setParentPhone}
                placeholder="+91 XXXXX XXXXX"
                placeholderTextColor="#9CA3AF"
                keyboardType="phone-pad"
              />
            </View>

            {/* ADDRESS */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>HOME / CURRENT ADDRESS *</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={address}
                onChangeText={setAddress}
                placeholder="House / Flat No, Street, City, State"
                placeholderTextColor="#9CA3AF"
                multiline
                numberOfLines={2}
              />
            </View>

            {/* EMAIL ADDRESS */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>EMAIL ADDRESS</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="name@example.com"
                placeholderTextColor="#9CA3AF"
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            {/* BLOOD GROUP */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>BLOOD GROUP</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.bloodRow}
              >
                {BLOOD_GROUPS.map((bg) => {
                  const isSelected = bloodGroup === bg;
                  return (
                    <TouchableOpacity
                      key={bg}
                      style={[styles.bloodPill, isSelected && styles.bloodPillSelected]}
                      onPress={() => setBloodGroup(bg)}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.bloodPillText,
                          isSelected && styles.bloodPillTextSelected,
                        ]}
                      >
                        {bg}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {/* SAVE BUTTON */}
            <TouchableOpacity
              style={styles.saveBtn}
              onPress={handleSave}
              disabled={saving}
              activeOpacity={0.8}
            >
              <Text style={styles.saveBtnText}>
                {saving ? 'SAVING...' : 'SAVE PROFILE CHANGES'}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    height: '90%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIcon: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#4B5563',
  },
  scroll: {
    padding: Spacing.lg,
  },
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  photoContainer: {
    position: 'relative',
    marginRight: Spacing.base,
  },
  photo: {
    width: 68,
    height: 68,
    borderRadius: 34,
  },
  photoPlaceholder: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoPlaceholderText: {
    fontSize: 26,
  },
  editBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#111827',
    alignItems: 'center',
    justifyContent: 'center',
  },
  editBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
  },
  photoInfo: {
    flex: 1,
  },
  photoLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
  },
  photoChangeText: {
    fontSize: 13,
    color: '#2563EB',
    fontWeight: '600',
    marginTop: 2,
  },
  fieldGroup: {
    marginBottom: Spacing.base,
  },
  label: {
    fontSize: 11,
    fontWeight: '800',
    color: '#4B5563',
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  input: {
    height: 48,
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    paddingHorizontal: Spacing.base,
    fontSize: 15,
    color: '#111827',
  },
  textArea: {
    height: 68,
    paddingTop: 10,
    textAlignVertical: 'top',
  },
  bloodRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4,
  },
  bloodPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.full,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  bloodPillSelected: {
    backgroundColor: '#B71C1C',
    borderColor: '#B71C1C',
  },
  bloodPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#374151',
  },
  bloodPillTextSelected: {
    color: '#FFFFFF',
  },
  saveBtn: {
    height: 52,
    borderRadius: Radius.md,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.base,
    marginBottom: Spacing.xxl,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
});
