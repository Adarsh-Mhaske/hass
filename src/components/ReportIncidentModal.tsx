// =============================================
// HASS - Report Safety Incident Modal
// Allows users to submit active safety hazards & disaster alerts
// =============================================

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  IncidentType,
  SeverityLevel,
  INCIDENT_TYPE_CONFIG,
  SEVERITY_CONFIG,
  incidentService,
} from '../services/incidentService';
import { Colors, Radius, Spacing, Typography } from '../theme';

interface Props {
  visible: boolean;
  onClose: () => void;
  userLatitude: number;
  userLongitude: number;
  currentAddress?: string;
  onIncidentReported?: () => void;
}

export function ReportIncidentModal({
  visible,
  onClose,
  userLatitude,
  userLongitude,
  currentAddress,
  onIncidentReported,
}: Props) {
  const [type, setType] = useState<IncidentType>('accident');
  const [severity, setSeverity] = useState<SeverityLevel>('high');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const incidentTypes: IncidentType[] = ['accident', 'flood', 'fire', 'blockage', 'collapse', 'other'];
  const severities: SeverityLevel[] = ['critical', 'high', 'medium', 'low'];

  async function handleSubmit() {
    if (!title.trim()) {
      Alert.alert('Missing Title', 'Please enter a short title for the incident.');
      return;
    }

    if (!description.trim()) {
      Alert.alert('Missing Description', 'Please provide a brief description of what happened.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await incidentService.createIncident({
        type,
        severity,
        title: title.trim(),
        description: description.trim(),
        latitude: userLatitude,
        longitude: userLongitude,
        address: currentAddress || undefined,
        is_demo: false,
      });

      if (res.success) {
        Alert.alert(
          'Incident Reported ✅',
          'Thank you for alerting your community. Your report is now live on the Safety Radar map.',
          [
            {
              text: 'OK',
              onPress: () => {
                setTitle('');
                setDescription('');
                onClose();
                if (onIncidentReported) onIncidentReported();
              },
            },
          ]
        );
      } else {
        Alert.alert('Submission Error', res.error || 'Could not submit incident. Please try again.');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Network exception occurred.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.modalOverlay}
      >
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <Text style={styles.headerEmoji}>🚨</Text>
              <Text style={styles.headerTitle}>Report Safety Incident</Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <Ionicons name="close" size={22} color="#94A3B8" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.scrollContent} showsVerticalScrollIndicator={false}>
            {/* Incident Type Selector */}
            <Text style={styles.sectionLabel}>SELECT INCIDENT TYPE</Text>
            <View style={styles.typeGrid}>
              {incidentTypes.map((t) => {
                const conf = INCIDENT_TYPE_CONFIG[t];
                const selected = type === t;
                return (
                  <TouchableOpacity
                    key={t}
                    style={[
                      styles.typeChip,
                      selected && { backgroundColor: conf.bgColor, borderColor: conf.color, borderWidth: 1.5 },
                    ]}
                    onPress={() => setType(t)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.typeEmoji}>{conf.emoji}</Text>
                    <Text
                      style={[styles.typeText, selected && { color: conf.color, fontWeight: '700' }]}
                      numberOfLines={1}
                    >
                      {conf.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Severity Level */}
            <Text style={styles.sectionLabel}>SEVERITY LEVEL</Text>
            <View style={styles.severityRow}>
              {severities.map((s) => {
                const conf = SEVERITY_CONFIG[s];
                const selected = severity === s;
                return (
                  <TouchableOpacity
                    key={s}
                    style={[
                      styles.severityChip,
                      selected && { backgroundColor: conf.badgeBg, borderColor: '#FFFFFF', borderWidth: 1 },
                    ]}
                    onPress={() => setSeverity(s)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.severityIcon}>{conf.icon}</Text>
                    <Text style={[styles.severityText, selected && { fontWeight: '900', color: '#FFFFFF' }]}>
                      {conf.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Location Pill */}
            <Text style={styles.sectionLabel}>INCIDENT LOCATION</Text>
            <View style={styles.locationBox}>
              <Ionicons name="location-sharp" size={18} color="#EF4444" />
              <View style={styles.locationTextWrap}>
                <Text style={styles.locationCoords}>
                  {userLatitude.toFixed(4)}° N, {userLongitude.toFixed(4)}° E
                </Text>
                <Text style={styles.locationAddress} numberOfLines={1}>
                  {currentAddress || 'Resolving nearby landmark...'}
                </Text>
              </View>
            </View>

            {/* Title Input */}
            <Text style={styles.sectionLabel}>HEADLINE / SHORT TITLE</Text>
            <TextInput
              style={styles.textInput}
              placeholder="e.g., Heavy Waterlogging under bypass"
              placeholderTextColor="#64748B"
              value={title}
              onChangeText={setTitle}
              maxLength={80}
            />

            {/* Description Input */}
            <Text style={styles.sectionLabel}>DESCRIPTION & ADVISORY</Text>
            <TextInput
              style={[styles.textInput, styles.textArea]}
              placeholder="Provide key details: How deep is the water? Is traffic blocked? Emergency vehicles present?"
              placeholderTextColor="#64748B"
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={4}
              maxLength={300}
            />

            {/* Community Notice */}
            <View style={styles.noticeBox}>
              <Ionicons name="information-circle-outline" size={18} color="#38BDF8" style={{ marginRight: 8 }} />
              <Text style={styles.noticeText}>
                Reports are visible to all nearby HASS users and community responders in real time.
              </Text>
            </View>
          </ScrollView>

          {/* Action Buttons */}
          <View style={styles.footer}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose} disabled={submitting}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.submitBtn, submitting && { opacity: 0.7 }]}
              onPress={handleSubmit}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.submitBtnText}>Publish Alert 🚨</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#0F121C',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: Spacing.lg,
    maxHeight: '88%',
    borderWidth: 1,
    borderColor: '#222A3E',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#1E2538',
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerEmoji: {
    fontSize: 22,
    marginRight: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1E2638',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    marginBottom: Spacing.md,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.8,
    marginTop: 12,
    marginBottom: 8,
  },
  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  typeChip: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#161B26',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#263045',
  },
  typeEmoji: {
    fontSize: 18,
    marginRight: 8,
  },
  typeText: {
    fontSize: 13,
    color: '#E2E8F0',
    fontWeight: '600',
    flex: 1,
  },
  severityRow: {
    flexDirection: 'row',
    gap: 8,
  },
  severityChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#161B26',
    borderRadius: 10,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: '#263045',
  },
  severityIcon: {
    fontSize: 12,
    marginRight: 4,
  },
  severityText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#CBD5E1',
  },
  locationBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#141824',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#222B40',
  },
  locationTextWrap: {
    marginLeft: 10,
    flex: 1,
  },
  locationCoords: {
    fontSize: 12,
    fontWeight: '700',
    color: '#F87171',
  },
  locationAddress: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  textInput: {
    backgroundColor: '#141824',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#FFFFFF',
    fontSize: 14,
    borderWidth: 1,
    borderColor: '#222B40',
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    borderRadius: 12,
    padding: 12,
    marginTop: 14,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
  },
  noticeText: {
    fontSize: 11,
    color: '#7DD3FC',
    flex: 1,
    lineHeight: 16,
  },
  footer: {
    flexDirection: 'row',
    gap: 12,
    paddingTop: 8,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: '#1A2133',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#94A3B8',
  },
  submitBtn: {
    flex: 2,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: '#E21E49',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#E21E49',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  submitBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
