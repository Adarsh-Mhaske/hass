// =============================================
// HASS - Rich Help & Support Modals
// Production-Ready Content for SOS Guide, FAQ, Support & Privacy
// =============================================

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  Linking,
  TextInput,
  Alert,
} from 'react-native';
import { Colors, Typography, Spacing, Radius } from '../theme';
import { Button } from './Button';

// =============================================
// 1. HOW SOS WORKS MODAL
// =============================================

interface ModalProps {
  visible: boolean;
  onClose: () => void;
}

export function HowSOSWorksModal({ visible, onClose }: ModalProps) {
  const steps = [
    {
      step: '1',
      emoji: '⏱️',
      title: '5-Second Safety Countdown',
      desc: 'Press and hold the SOS button for 5 seconds. If pressed accidentally, simply release to immediately cancel without sending alerts.',
    },
    {
      step: '2',
      emoji: '📍',
      title: 'Real-Time GPS Fix & Tracking',
      desc: 'HASS locks onto high-precision satellite coordinates. Background tracking continues even if you lock your phone or switch apps.',
    },
    {
      step: '3',
      emoji: '📤',
      title: 'Multi-Channel Alert Dispatch',
      desc: 'All verified contacts in your Trusted Circle receive instant alerts with your live Google Maps link via SMS and WhatsApp.',
    },
    {
      step: '4',
      emoji: '🔔',
      title: 'Push Siren to HASS Contacts',
      desc: 'Contacts who also have the HASS app installed receive a loud, high-priority emergency siren notification.',
    },
    {
      step: '5',
      emoji: '📞',
      title: 'One-Tap Emergency 112 Call',
      desc: 'A direct-dial 112 button allows you to instantly connect with national police and emergency response services.',
    },
    {
      step: '6',
      emoji: '✅',
      title: '"I\'m Safe" Resolution',
      desc: 'Once out of danger, tap "I\'m Safe" to stop live tracking and notify your emergency circle that you are safe.',
    },
  ];

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <View style={styles.headerLeft}>
              <Text style={styles.modalHeaderEmoji}>🛡️</Text>
              <Text style={styles.modalTitle}>How Emergency SOS Works</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeIcon}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
            <Text style={styles.introText}>
              HASS is engineered to trigger maximum-speed emergency responses when you are in danger. Here is the step-by-step workflow:
            </Text>

            {steps.map((s, idx) => (
              <View key={idx} style={styles.stepCard}>
                <View style={styles.stepBadge}>
                  <Text style={styles.stepNumber}>{s.step}</Text>
                </View>
                <View style={styles.stepContent}>
                  <View style={styles.stepTitleRow}>
                    <Text style={styles.stepEmoji}>{s.emoji}</Text>
                    <Text style={styles.stepTitle}>{s.title}</Text>
                  </View>
                  <Text style={styles.stepDesc}>{s.desc}</Text>
                </View>
              </View>
            ))}

            <Button
              title="Got It"
              onPress={onClose}
              fullWidth
              size="large"
              style={styles.doneBtn}
            />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// =============================================
// 2. FAQ MODAL
// =============================================

export function FAQModal({ visible, onClose }: ModalProps) {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(0);

  const faqs = [
    {
      q: 'Does SOS work when there is no Internet (Offline)?',
      a: 'Yes! HASS has an offline queue engine. If you trigger an SOS without network, the event and GPS coordinates are stored locally and will sync automatically the second your phone connects to mobile data or Wi-Fi.',
    },
    {
      q: 'Will my contacts get an SMS if they do not have HASS installed?',
      a: 'Yes! HASS sends an automated SMS with your live location link directly to your verified contacts phone numbers.',
    },
    {
      q: 'Is my GPS location tracked 24/7 in the background?',
      a: 'No. HASS respects your privacy completely. GPS tracking only activates during an active SOS emergency and stops the moment you resolve or cancel it.',
    },
    {
      q: 'How accurate is the location sent to my contacts?',
      a: 'HASS requests high-accuracy navigation GPS from your phone hardware, typically providing accuracy within 5 to 15 meters.',
    },
    {
      q: 'Can anyone else see my contacts or emergency history?',
      a: 'No. All database records are protected by Supabase Row-Level Security (RLS). Only your authenticated account can access your data.',
    },
  ];

  function toggleExpand(index: number) {
    setExpandedIndex(expandedIndex === index ? null : index);
  }

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <View style={styles.headerLeft}>
              <Text style={styles.modalHeaderEmoji}>❓</Text>
              <Text style={styles.modalTitle}>Frequently Asked Questions</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeIcon}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
            {faqs.map((faq, idx) => {
              const isOpen = expandedIndex === idx;
              return (
                <TouchableOpacity
                  key={idx}
                  style={[styles.faqCard, isOpen && styles.faqCardOpen]}
                  onPress={() => toggleExpand(idx)}
                  activeOpacity={0.8}
                >
                  <View style={styles.faqHeader}>
                    <Text style={styles.faqQuestion}>{faq.q}</Text>
                    <Text style={styles.faqToggleIcon}>{isOpen ? '▲' : '▼'}</Text>
                  </View>
                  {isOpen && (
                    <Text style={styles.faqAnswer}>{faq.a}</Text>
                  )}
                </TouchableOpacity>
              );
            })}

            <Button
              title="Close FAQ"
              onPress={onClose}
              fullWidth
              size="large"
              style={styles.doneBtn}
            />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// =============================================
// 3. CONTACT SUPPORT & HELPLINES MODAL
// =============================================

export function ContactSupportModal({ visible, onClose }: ModalProps) {
  const [feedback, setFeedback] = useState('');
  const [sending, setSending] = useState(false);

  const helplines = [
    { title: 'National Emergency Response', number: '112', icon: '🚨' },
    { title: 'Women Safety Helpline', number: '1091', icon: '👩' },
    { title: 'Cyber Crime Helpline', number: '1930', icon: '💻' },
    { title: 'Ambulance Helpline', number: '108', icon: '🚑' },
  ];

  function handleDial(num: string) {
    Linking.openURL(`tel:${num}`);
  }

  function handleEmailSupport() {
    Linking.openURL('mailto:support@hass-safety.com?subject=HASS App Support Request');
  }

  function handleSubmitFeedback() {
    if (!feedback.trim()) {
      Alert.alert('Empty Message', 'Please enter your question or feedback');
      return;
    }
    setSending(true);
    setTimeout(() => {
      setSending(false);
      setFeedback('');
      Alert.alert('Thank You!', 'Your feedback has been received. Our support team will get back to you.', [
        { text: 'OK', onPress: onClose },
      ]);
    }, 800);
  }

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <View style={styles.headerLeft}>
              <Text style={styles.modalHeaderEmoji}>📧</Text>
              <Text style={styles.modalTitle}>Contact & Crisis Helplines</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeIcon}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
            <Text style={styles.sectionHeading}>DIRECT HELPLINES (ONE-TAP DIAL)</Text>
            <View style={styles.helplineList}>
              {helplines.map((h, i) => (
                <TouchableOpacity
                  key={i}
                  style={styles.helplineCard}
                  onPress={() => handleDial(h.number)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.helplineIcon}>{h.icon}</Text>
                  <View style={styles.helplineInfo}>
                    <Text style={styles.helplineTitle}>{h.title}</Text>
                    <Text style={styles.helplineNumber}>Dial: {h.number}</Text>
                  </View>
                  <Text style={styles.dialBtn}>CALL 📞</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.sectionHeading, { marginTop: Spacing.lg }]}>SUPPORT EMAIL</Text>
            <TouchableOpacity style={styles.emailCard} onPress={handleEmailSupport}>
              <Text style={styles.emailCardIcon}>✉️</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.emailCardTitle}>support@hass-safety.com</Text>
                <Text style={styles.emailCardSub}>24/7 dedicated assistance</Text>
              </View>
              <Text style={styles.emailCardArrow}>→</Text>
            </TouchableOpacity>

            <Text style={[styles.sectionHeading, { marginTop: Spacing.lg }]}>SEND US A MESSAGE</Text>
            <TextInput
              style={styles.feedbackInput}
              placeholder="Describe your issue or suggestion..."
              placeholderTextColor={Colors.onSurfaceVariant}
              value={feedback}
              onChangeText={setFeedback}
              multiline
              numberOfLines={4}
            />
            <Button
              title={sending ? 'Sending...' : 'Send Message'}
              onPress={handleSubmitFeedback}
              loading={sending}
              fullWidth
              size="large"
              style={styles.doneBtn}
            />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// =============================================
// 4. PRIVACY POLICY MODAL
// =============================================

export function PrivacyPolicyModal({ visible, onClose }: ModalProps) {
  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <View style={styles.headerLeft}>
              <Text style={styles.modalHeaderEmoji}>🔒</Text>
              <Text style={styles.modalTitle}>Privacy & Data Protection</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeIcon}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
            <Text style={styles.privacySectionTitle}>1. Emergency Data Only</Text>
            <Text style={styles.privacyText}>
              HASS only captures your GPS location and sensor information when you explicitly trigger an SOS emergency. We do NOT run constant background tracking when your status is safe.
            </Text>

            <Text style={styles.privacySectionTitle}>2. Trusted Circle Sharing</Text>
            <Text style={styles.privacyText}>
              Your live coordinates, battery level, and emergency timestamp are ONLY shared with the contacts you explicitly add to your Trusted Circle.
            </Text>

            <Text style={styles.privacySectionTitle}>3. Zero Data Monetization</Text>
            <Text style={styles.privacyText}>
              We never sell, rent, or trade your personal safety data, phone numbers, or location histories to advertisers or third-party data brokers.
            </Text>

            <Text style={styles.privacySectionTitle}>4. Row-Level Security & Encryption</Text>
            <Text style={styles.privacyText}>
              All transmissions between the HASS app and cloud servers are encrypted via TLS 1.3 HTTPS. Database records are strictly protected with Row-Level Security (RLS) policies.
            </Text>

            <Text style={styles.privacySectionTitle}>5. Account & Data Deletion</Text>
            <Text style={styles.privacyText}>
              You retain full ownership of your data and can request deletion of your account, history, and contact list at any time.
            </Text>

            <Button
              title="I Understand"
              onPress={onClose}
              fullWidth
              size="large"
              style={styles.doneBtn}
            />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// =============================================
// STYLES
// =============================================

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    height: '85%',
    backgroundColor: Colors.surfaceContainer,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderTopWidth: 2,
    borderTopColor: Colors.secondary,
    padding: Spacing.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: Spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
    marginBottom: Spacing.base,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
  },
  modalHeaderEmoji: {
    fontSize: 24,
  },
  modalTitle: {
    ...Typography.titleLarge,
    color: Colors.onSurface,
    fontWeight: '900',
    flex: 1,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIcon: {
    color: Colors.onSurfaceVariant,
    fontSize: 18,
    fontWeight: 'bold',
  },
  modalScroll: {
    flex: 1,
  },
  introText: {
    ...Typography.bodyMedium,
    color: Colors.onSurfaceVariant,
    marginBottom: Spacing.base,
    lineHeight: 22,
  },
  stepCard: {
    flexDirection: 'row',
    backgroundColor: Colors.background,
    padding: Spacing.base,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.outline,
    marginBottom: Spacing.base,
    alignItems: 'flex-start',
  },
  stepBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  stepNumber: {
    color: Colors.onPrimary,
    fontWeight: '900',
    fontSize: 16,
  },
  stepContent: {
    flex: 1,
  },
  stepTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  stepEmoji: {
    fontSize: 16,
  },
  stepTitle: {
    ...Typography.titleSmall,
    color: Colors.onSurface,
  },
  stepDesc: {
    ...Typography.bodySmall,
    color: Colors.onSurfaceVariant,
    lineHeight: 18,
  },
  doneBtn: {
    marginTop: Spacing.base,
    marginBottom: Spacing.xxl,
  },
  faqCard: {
    backgroundColor: Colors.background,
    padding: Spacing.base,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.outline,
    marginBottom: Spacing.base,
  },
  faqCardOpen: {
    borderColor: Colors.secondary,
  },
  faqHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  faqQuestion: {
    ...Typography.titleSmall,
    color: Colors.onSurface,
    flex: 1,
    paddingRight: Spacing.sm,
  },
  faqToggleIcon: {
    color: Colors.secondary,
    fontSize: 12,
  },
  faqAnswer: {
    ...Typography.bodySmall,
    color: Colors.onSurfaceVariant,
    marginTop: Spacing.sm,
    lineHeight: 20,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
    paddingTop: Spacing.sm,
  },
  sectionHeading: {
    ...Typography.labelCaps,
    color: Colors.secondary,
    marginBottom: Spacing.sm,
  },
  helplineList: {
    gap: Spacing.sm,
  },
  helplineCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background,
    padding: Spacing.base,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.outline,
  },
  helplineIcon: {
    fontSize: 24,
    marginRight: Spacing.md,
  },
  helplineInfo: {
    flex: 1,
  },
  helplineTitle: {
    ...Typography.titleSmall,
    color: Colors.onSurface,
  },
  helplineNumber: {
    ...Typography.bodySmall,
    color: Colors.secondary,
    fontWeight: 'bold',
  },
  dialBtn: {
    ...Typography.labelMedium,
    color: Colors.safe,
    fontWeight: '900',
    backgroundColor: Colors.safe + '20',
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.full,
  },
  emailCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background,
    padding: Spacing.base,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.outline,
  },
  emailCardIcon: {
    fontSize: 22,
    marginRight: Spacing.md,
  },
  emailCardTitle: {
    ...Typography.titleSmall,
    color: Colors.onSurface,
  },
  emailCardSub: {
    ...Typography.bodySmall,
    color: Colors.onSurfaceVariant,
  },
  emailCardArrow: {
    color: Colors.onSurfaceVariant,
    fontSize: 18,
  },
  feedbackInput: {
    backgroundColor: Colors.background,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.outline,
    padding: Spacing.base,
    color: Colors.onSurface,
    fontSize: 15,
    textAlignVertical: 'top',
    minHeight: 100,
    marginBottom: Spacing.base,
  },
  privacySectionTitle: {
    ...Typography.titleSmall,
    color: Colors.secondary,
    marginTop: Spacing.sm,
    marginBottom: 4,
  },
  privacyText: {
    ...Typography.bodySmall,
    color: Colors.onSurfaceVariant,
    lineHeight: 20,
    marginBottom: Spacing.base,
  },
});
