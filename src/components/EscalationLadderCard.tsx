// =============================================
// HASS - Emergency Escalation Ladder Card
// Visual 3-tier sequential escalation UI with live 60s watchdog countdown
// =============================================

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Spacing, Typography } from '../theme';
import { EscalationContact } from '../services/escalationService';

interface Props {
  ladder: EscalationContact[];
  currentTier: 1 | 2 | 3;
  secondsRemaining: number;
  isPaused: boolean;
  onManualEscalate: () => void;
  onMarkResponded: () => void;
  onCallContact: (phone: string) => void;
  onWhatsAppContact: (contact: EscalationContact) => void;
}

export function EscalationLadderCard({
  ladder,
  currentTier,
  secondsRemaining,
  isPaused,
  onManualEscalate,
  onMarkResponded,
  onCallContact,
  onWhatsAppContact,
}: Props) {
  const currentContact = ladder.find((c) => c.tier === currentTier) || ladder[0];
  const nextContact = ladder.find((c) => c.tier === currentTier + 1);

  // Calculate percentage of 60 seconds elapsed
  const progressPercent = Math.max(0, Math.min(100, ((60 - secondsRemaining) / 60) * 100));

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={[styles.pulseDot, isPaused ? styles.dotPaused : styles.dotActive]} />
          <Text style={styles.headerTitle}>EMERGENCY ESCALATION CHAIN</Text>
        </View>
        <View style={styles.timerBadge}>
          <Ionicons name="timer-outline" size={14} color="#F59E0B" style={{ marginRight: 4 }} />
          <Text style={styles.timerText}>
            {isPaused ? 'PAUSED' : `00:${secondsRemaining < 10 ? '0' : ''}${secondsRemaining}s`}
          </Text>
        </View>
      </View>

      {/* Dynamic Subtitle / Status */}
      <Text style={styles.subtitle}>
        {isPaused
          ? '✅ Contact responded. Auto-escalation is paused.'
          : currentTier === 3
          ? '🚨 Final Critical Tier: Reaching 3rd contact & Emergency Services'
          : `If ${currentContact?.name || 'Primary'} doesn't respond in ${secondsRemaining}s, escalates to ${
              nextContact?.name || 'Secondary'
            }.`}
      </Text>

      {/* Progress Bar */}
      {!isPaused && currentTier < 3 && (
        <View style={styles.progressBarBg}>
          <View style={[styles.progressBarFill, { width: `${progressPercent}%` }]} />
        </View>
      )}

      {/* 3-Tier Steps */}
      <View style={styles.ladderList}>
        {ladder.map((contact, index) => {
          const isActive = contact.tier === currentTier && !isPaused;
          const isEscalated = contact.tier < currentTier;
          const isResponded = isPaused && contact.tier === currentTier;
          const isPending = contact.tier > currentTier;

          return (
            <View
              key={contact.tier}
              style={[
                styles.tierCard,
                isActive && styles.tierCardActive,
                isResponded && styles.tierCardResponded,
              ]}
            >
              {/* Step indicator */}
              <View
                style={[
                  styles.tierNumberCircle,
                  isActive && styles.circleActive,
                  isEscalated && styles.circleEscalated,
                  isResponded && styles.circleResponded,
                  isPending && styles.circlePending,
                ]}
              >
                {isResponded ? (
                  <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                ) : isEscalated ? (
                  <Ionicons name="arrow-forward" size={14} color="#F59E0B" />
                ) : (
                  <Text style={styles.circleText}>{contact.tier}</Text>
                )}
              </View>

              {/* Contact info */}
              <View style={styles.contactDetails}>
                <View style={styles.contactNameRow}>
                  <Text style={[styles.contactName, isActive && styles.nameActive]}>
                    {contact.name}
                  </Text>
                  <View
                    style={[
                      styles.statusPill,
                      isActive && styles.pillActive,
                      isEscalated && styles.pillEscalated,
                      isResponded && styles.pillResponded,
                      isPending && styles.pillPending,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusPillText,
                        isActive && styles.pillTextActive,
                        isEscalated && styles.pillTextEscalated,
                        isResponded && styles.pillTextResponded,
                        isPending && styles.pillTextPending,
                      ]}
                    >
                      {isResponded
                        ? 'RESPONDED'
                        : isActive
                        ? 'ACTIVE'
                        : isEscalated
                        ? 'ESCALATED'
                        : 'PENDING'}
                    </Text>
                  </View>
                </View>

                <Text style={styles.contactSubtitle}>
                  {contact.tierLabel} • {contact.phone}
                </Text>

                {/* Quick actions for currently active contact */}
                {isActive && (
                  <View style={styles.quickActionRow}>
                    <TouchableOpacity
                      style={styles.actionCallBtn}
                      activeOpacity={0.8}
                      onPress={() => onCallContact(contact.phone)}
                    >
                      <Ionicons name="call" size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
                      <Text style={styles.actionBtnText}>CALL</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.actionWaBtn}
                      activeOpacity={0.8}
                      onPress={() => onWhatsAppContact(contact)}
                    >
                      <Ionicons
                        name="logo-whatsapp"
                        size={14}
                        color="#FFFFFF"
                        style={{ marginRight: 6 }}
                      />
                      <Text style={styles.actionBtnText}>WHATSAPP ALERT</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>
          );
        })}
      </View>

      {/* Ladder Controls */}
      <View style={styles.controlsRow}>
        {currentTier < 3 && !isPaused && (
          <TouchableOpacity
            style={styles.escalateNowBtn}
            activeOpacity={0.8}
            onPress={onManualEscalate}
          >
            <Ionicons name="flash" size={14} color="#F59E0B" style={{ marginRight: 6 }} />
            <Text style={styles.escalateNowText}>
              ESCALATE TO {nextContact?.name?.toUpperCase() || 'NEXT'} NOW
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[styles.respondedBtn, isPaused && styles.respondedBtnActive]}
          activeOpacity={0.8}
          onPress={onMarkResponded}
        >
          <Ionicons
            name={isPaused ? 'refresh-circle' : 'checkmark-circle'}
            size={16}
            color="#FFFFFF"
            style={{ marginRight: 6 }}
          />
          <Text style={styles.respondedBtnText}>
            {isPaused ? 'RESUME WATCHDOG' : 'CONTACT RESPONDED (I AM SAFE)'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#13131A',
    borderRadius: Radius.lg,
    padding: Spacing.base,
    borderWidth: 1,
    borderColor: '#262635',
    marginBottom: Spacing.base,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotActive: {
    backgroundColor: '#EF4444',
  },
  dotPaused: {
    backgroundColor: '#10B981',
  },
  headerTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#F8FAFC',
    letterSpacing: 0.8,
  },
  timerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  timerText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#F59E0B',
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 12,
    color: '#94A3B8',
    marginBottom: Spacing.sm,
    lineHeight: 16,
  },
  progressBarBg: {
    height: 4,
    backgroundColor: '#1E293B',
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: Spacing.md,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#F59E0B',
  },
  ladderList: {
    gap: 10,
    marginBottom: Spacing.base,
  },
  tierCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#1A1A24',
    padding: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  tierCardActive: {
    backgroundColor: '#201824',
    borderColor: '#E21E49',
  },
  tierCardResponded: {
    backgroundColor: '#0F241E',
    borderColor: '#10B981',
  },
  tierNumberCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    marginTop: 2,
  },
  circleActive: {
    backgroundColor: '#E21E49',
  },
  circleEscalated: {
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  circleResponded: {
    backgroundColor: '#10B981',
  },
  circlePending: {
    backgroundColor: '#262635',
  },
  circleText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  contactDetails: {
    flex: 1,
  },
  contactNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  contactName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#E2E8F0',
  },
  nameActive: {
    color: '#FFFFFF',
    fontWeight: '900',
  },
  statusPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radius.sm,
  },
  pillActive: {
    backgroundColor: 'rgba(226, 30, 73, 0.2)',
  },
  pillEscalated: {
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
  },
  pillResponded: {
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
  },
  pillPending: {
    backgroundColor: 'rgba(148, 163, 184, 0.1)',
  },
  statusPillText: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  pillTextActive: {
    color: '#E21E49',
  },
  pillTextEscalated: {
    color: '#F59E0B',
  },
  pillTextResponded: {
    color: '#10B981',
  },
  pillTextPending: {
    color: '#64748B',
  },
  contactSubtitle: {
    fontSize: 11,
    color: '#94A3B8',
  },
  quickActionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  actionCallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2563EB',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.sm,
  },
  actionWaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#16A34A',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.sm,
  },
  actionBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  controlsRow: {
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
    paddingTop: Spacing.sm,
  },
  escalateNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    paddingVertical: 9,
    borderRadius: Radius.md,
  },
  escalateNowText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#F59E0B',
    letterSpacing: 0.5,
  },
  respondedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10B981',
    paddingVertical: 9,
    borderRadius: Radius.md,
  },
  respondedBtnActive: {
    backgroundColor: '#374151',
  },
  respondedBtnText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
});
