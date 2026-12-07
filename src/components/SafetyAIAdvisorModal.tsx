// =============================================
// HASS - Safety AI Advisor Modal Component
// Matches Image 4: Zero-Cloud banner, protocols & Gemini AI Chat Bot
// =============================================

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Colors, Spacing, Radius } from '../theme';
import { askGeminiSafetyAdvisor, ChatMessage } from '../services/geminiService';

interface Props {
  visible: boolean;
  onClose: () => void;
  onStartCheckIn?: () => void;
}

type ProtocolType = 'NIGHT_TRAVEL' | 'CAB_SAFETY' | 'FIRST_AID' | 'STRANGER';

export function SafetyAIAdvisorModal({ visible, onClose, onStartCheckIn }: Props) {
  const [activeProtocol, setActiveProtocol] = useState<ProtocolType>('NIGHT_TRAVEL');
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const protocols = {
    NIGHT_TRAVEL: {
      title: 'Walking Alone at Night',
      icon: '✈️',
      label: 'NIGHT TRAVEL',
      steps: [
        'Set a 15-minute Safety Check-In timer in HASS before starting your walk.',
        'Keep one ear free from headphones to stay aware of surroundings.',
        'Stay on well-lit main streets; avoid isolated alleys or short-cuts.',
        'Share your live location with your primary contact in 1 tap.',
      ],
      action: 'Start 15m Check-in',
    },
    CAB_SAFETY: {
      title: 'Cab / Ride Safety Protocol',
      icon: '🚗',
      label: 'CAB / RIDE SAFETY',
      steps: [
        'Confirm driver name & vehicle license plate before entering.',
        'Sit behind the driver in the back passenger seat.',
        'Share your ride tracking link via WhatsApp directly to your parents.',
        'If route deviates, speak loudly on the phone or trigger Silent SOS.',
      ],
      action: 'Share WhatsApp Alert',
    },
    FIRST_AID: {
      title: 'Emergency Medical First-Aid',
      icon: '🩺',
      label: 'EMERGENCY FIRST-AID',
      steps: [
        'Check responsiveness: Tap shoulders firmly and check for breathing.',
        'For severe bleeding, apply firm, continuous direct pressure with cloth.',
        'For choking, lean person forward and perform 5 sharp back blows.',
        'Immediately dial 112 / 108 for professional ambulance dispatch.',
      ],
      action: 'Call 112 Helpline',
    },
    STRANGER: {
      title: 'Suspicious Stranger / Stalker',
      icon: '⚠️',
      label: 'STRANGER ALERT',
      steps: [
        'Do not head home — enter the nearest crowded store or open establishment.',
        'Turn around and look directly at them so they know you are alert.',
        'Fake a loud call: "I am right outside, coming in now!"',
        'If they approach, make loud noise and trigger HASS SOS.',
      ],
      action: 'Trigger Emergency SOS',
    },
  };

  async function handleSendQuestion(textToSend?: string) {
    const q = (textToSend || question).trim();
    if (!q || loading) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: 'user',
      text: q,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setQuestion('');
    setLoading(true);

    try {
      const replyText = await askGeminiSafetyAdvisor(q, newMessages);
      const aiMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: 'assistant',
        text: replyText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages([...newMessages, aiMsg]);
    } catch (err) {
      console.error('AI chat error:', err);
    } finally {
      setLoading(false);
    }
  }

  const current = protocols[activeProtocol];

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <View style={styles.headerLeft}>
              <Text style={styles.starIcon}>✨</Text>
              <View>
                <Text style={styles.modalTitle}>HASS SAFETY AI ADVISOR</Text>
                <Text style={styles.modalSubtitle}>
                  Offline-First Intelligent Risk & First-Aid Assistant
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeIcon}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.scrollContent} showsVerticalScrollIndicator={false}>
            {/* Zero-Cloud Reliability Banner */}
            <View style={styles.reliabilityBanner}>
              <View style={styles.checkIconCircle}>
                <Text style={styles.checkIcon}>✔</Text>
              </View>
              <Text style={styles.bannerText}>
                Core SOS operates with 100% Zero-Cloud reliability. AI provides offline safety advice.
              </Text>
            </View>

            {/* Explore Safety Protocols */}
            <Text style={styles.sectionHeading}>EXPLORE SAFETY PROTOCOLS</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.protocolTabs}
            >
              {(Object.keys(protocols) as ProtocolType[]).map((key) => {
                const item = protocols[key];
                const isActive = activeProtocol === key;
                return (
                  <TouchableOpacity
                    key={key}
                    style={[styles.protocolTab, isActive && styles.protocolTabActive]}
                    onPress={() => setActiveProtocol(key)}
                  >
                    <Text style={styles.tabIcon}>{item.icon}</Text>
                    <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Selected Protocol Card */}
            <View style={styles.protocolCard}>
              <View style={styles.protocolTitleRow}>
                <Text style={styles.protocolIcon}>{current.icon}</Text>
                <Text style={styles.protocolTitle}>{current.title}</Text>
              </View>

              {current.steps.map((step, idx) => (
                <View key={idx} style={styles.stepItem}>
                  <View style={styles.stepNumberBadge}>
                    <Text style={styles.stepNumberText}>{idx + 1}</Text>
                  </View>
                  <Text style={styles.stepText}>{step}</Text>
                </View>
              ))}

              {onStartCheckIn && activeProtocol === 'NIGHT_TRAVEL' && (
                <TouchableOpacity
                  style={styles.quickActionBtn}
                  onPress={() => {
                    onClose();
                    onStartCheckIn();
                  }}
                >
                  <Text style={styles.quickActionText}>⏰ Open Safety Check-In</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Chat History */}
            {messages.length > 0 && (
              <View style={styles.chatSection}>
                <Text style={styles.sectionHeading}>SAFETY ADVISOR CONVERSATION</Text>
                {messages.map((m) => (
                  <View
                    key={m.id}
                    style={[
                      styles.chatBubble,
                      m.sender === 'user' ? styles.userBubble : styles.aiBubble,
                    ]}
                  >
                    <Text style={styles.bubbleSender}>
                      {m.sender === 'user' ? 'You' : '🛡️ HASS AI Advisor'}
                    </Text>
                    <Text style={styles.bubbleText}>{m.text}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Question Input Section */}
            <View style={styles.askSection}>
              <Text style={styles.sectionHeading}>ASK SAFETY & FIRST-AID QUESTION</Text>
              <View style={styles.inputRow}>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. What to do if followed by stranger?"
                  placeholderTextColor="#9CA3AF"
                  value={question}
                  onChangeText={setQuestion}
                  onSubmitEditing={() => handleSendQuestion()}
                />
                <TouchableOpacity
                  style={[styles.sendBtn, (!question.trim() || loading) && styles.sendBtnDisabled]}
                  onPress={() => handleSendQuestion()}
                  disabled={!question.trim() || loading}
                >
                  {loading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.sendIcon}>➤</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>

            {/* Close Button */}
            <TouchableOpacity style={styles.closeModalBtn} onPress={onClose}>
              <Text style={styles.closeModalBtnText}>CLOSE ADVISOR</Text>
            </TouchableOpacity>
          </ScrollView>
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
    height: '92%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0F172A',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.base,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  starIcon: {
    fontSize: 22,
    marginRight: 10,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: Spacing.sm,
  },
  closeIcon: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  scrollContent: {
    padding: Spacing.lg,
  },
  reliabilityBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: Radius.md,
    padding: Spacing.base,
    marginBottom: Spacing.lg,
  },
  checkIconCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  checkIcon: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  bannerText: {
    flex: 1,
    fontSize: 13,
    color: '#065F46',
    fontWeight: '600',
    lineHeight: 18,
  },
  sectionHeading: {
    fontSize: 12,
    fontWeight: '800',
    color: '#475569',
    letterSpacing: 0.8,
    marginBottom: Spacing.sm,
    textTransform: 'uppercase',
  },
  protocolTabs: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: Spacing.base,
  },
  protocolTab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.full,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  protocolTabActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  tabIcon: {
    fontSize: 14,
    marginRight: 6,
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  tabLabelActive: {
    color: '#FFFFFF',
  },
  protocolCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: Radius.lg,
    padding: Spacing.base,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: Spacing.lg,
  },
  protocolTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  protocolIcon: {
    fontSize: 20,
    marginRight: 8,
  },
  protocolTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
  },
  stepNumberBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    marginTop: 1,
  },
  stepNumberText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  stepText: {
    flex: 1,
    fontSize: 14,
    color: '#334155',
    lineHeight: 20,
  },
  quickActionBtn: {
    marginTop: Spacing.sm,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    borderRadius: Radius.md,
    paddingVertical: 10,
    alignItems: 'center',
  },
  quickActionText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4338CA',
  },
  chatSection: {
    marginBottom: Spacing.lg,
  },
  chatBubble: {
    padding: Spacing.base,
    borderRadius: Radius.md,
    marginBottom: Spacing.sm,
  },
  userBubble: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    alignSelf: 'flex-end',
    maxWidth: '90%',
  },
  aiBubble: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  bubbleSender: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    marginBottom: 4,
  },
  bubbleText: {
    fontSize: 14,
    color: '#1E293B',
    lineHeight: 21,
  },
  askSection: {
    marginBottom: Spacing.xl,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    flex: 1,
    height: 48,
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: Spacing.base,
    fontSize: 14,
    color: '#0F172A',
  },
  sendBtn: {
    width: 48,
    height: 48,
    borderRadius: Radius.md,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: '#94A3B8',
  },
  sendIcon: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
  closeModalBtn: {
    height: 48,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xxl,
  },
  closeModalBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#334155',
    letterSpacing: 0.5,
  },
});
