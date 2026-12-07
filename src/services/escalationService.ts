// =============================================
// HASS - Emergency Escalation Service
// Manages 3-tier sequential escalation chain (Primary -> Secondary -> 3rd Contact / 112)
// with 60-second watchdog timers
// =============================================

import { Linking, Alert, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { supabase } from './supabase';
import { UserSafetyProfile } from './profileService';

export interface EscalationContact {
  tier: 1 | 2 | 3;
  tierLabel: string;
  name: string;
  phone: string;
  relationship?: string;
  status: 'pending' | 'active' | 'escalated' | 'responded';
  notifiedAt?: Date;
}

export const WATCHDOG_TIMEOUT_SECONDS = 60; // 1 minute per escalation tier

class EscalationService {
  /**
   * Constructs the 3-tier escalation ladder from user's contacts & profile
   */
  buildEscalationLadder(
    rawContacts: Array<{ id?: string; name: string; phone: string; type?: string }>,
    profile?: UserSafetyProfile | null
  ): EscalationContact[] {
    const ladder: EscalationContact[] = [];

    // Filter valid contacts
    const valid = rawContacts.filter((c) => c && c.phone && c.phone.trim().length > 0);

    // Tier 1: Primary Contact
    if (valid.length > 0) {
      ladder.push({
        tier: 1,
        tierLabel: 'Primary Contact',
        name: valid[0].name || 'Primary Guardian',
        phone: valid[0].phone,
        relationship: 'Primary Guardian',
        status: 'active',
        notifiedAt: new Date(),
      });
    } else if (profile?.parentPhone) {
      ladder.push({
        tier: 1,
        tierLabel: 'Primary Contact',
        name: 'Parent / Guardian',
        phone: profile.parentPhone,
        relationship: 'Guardian',
        status: 'active',
        notifiedAt: new Date(),
      });
    } else {
      ladder.push({
        tier: 1,
        tierLabel: 'Primary Contact',
        name: 'Emergency Response',
        phone: '112',
        relationship: 'National Emergency',
        status: 'active',
        notifiedAt: new Date(),
      });
    }

    // Tier 2: Secondary Contact
    if (valid.length > 1) {
      ladder.push({
        tier: 2,
        tierLabel: 'Secondary Contact',
        name: valid[1].name || 'Secondary Contact',
        phone: valid[1].phone,
        relationship: 'Secondary',
        status: 'pending',
      });
    } else if (ladder[0].phone !== '112') {
      ladder.push({
        tier: 2,
        tierLabel: 'Secondary Contact',
        name: 'National Emergency Control',
        phone: '112',
        relationship: 'Police & Emergency',
        status: 'pending',
      });
    } else {
      ladder.push({
        tier: 2,
        tierLabel: 'Secondary Contact',
        name: 'Ambulance & Medical Helpline',
        phone: '108',
        relationship: 'Medical Relief',
        status: 'pending',
      });
    }

    // Tier 3: Tertiary Contact / 112 Emergency
    if (valid.length > 2) {
      ladder.push({
        tier: 3,
        tierLabel: '3rd Contact',
        name: valid[2].name || '3rd Emergency Contact',
        phone: valid[2].phone,
        relationship: 'Family / Friend',
        status: 'pending',
      });
    } else {
      const alreadyHas112 = ladder.some((l) => l.phone === '112');
      ladder.push({
        tier: 3,
        tierLabel: 'Tertiary / Public Help',
        name: alreadyHas112 ? 'Disaster Management Helpline' : 'National Emergency Response (112)',
        phone: alreadyHas112 ? '1077' : '112',
        relationship: 'Emergency Dispatch',
        status: 'pending',
      });
    }

    return ladder;
  }

  /**
   * Generates tailored escalation SOS message for Tier 1, Tier 2, or Tier 3
   */
  formatEscalationMessage(
    tier: 1 | 2 | 3,
    userName: string,
    locationStr: string,
    batteryLevel: number,
    previousContactName?: string
  ): string {
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (tier === 1) {
      return `🚨 EMERGENCY SOS ALERT!
${userName} needs immediate help!
📍 Live Location: ${locationStr}
🔋 Battery: ${batteryLevel}%
⏰ Time: ${timeStr}
Please respond or call immediately! - HASS`;
    }

    if (tier === 2) {
      return `⚠️ ESCALATION LEVEL 2: URGENT!
Primary contact (${previousContactName || 'Guardian'}) did NOT respond within 60 seconds!
${userName} is in potential danger and needs urgent intervention.
📍 Live GPS Location: ${locationStr}
🔋 Battery: ${batteryLevel}%
⏰ Escalated At: ${timeStr}
Call or dispatch help immediately! - HASS`;
    }

    // Tier 3: Critical Final Escalation
    return `🚨 CRITICAL ESCALATION LEVEL 3: IMMEDIATE ACTION REQUIRED!
Neither primary nor secondary contacts responded in 2 minutes!
${userName} requires emergency rescue/intervention.
📍 Live GPS Location: ${locationStr}
🔋 Battery: ${batteryLevel}%
⏰ Time: ${timeStr}
Please coordinate emergency dispatch! - HASS`;
  }

  /**
   * Dispatches WhatsApp alert to target contact
   */
  async sendWhatsAppAlert(contactPhone: string, message: string): Promise<boolean> {
    try {
      const cleanDigits = contactPhone.replace(/\D/g, '');
      let formattedPhone = cleanDigits;
      if (formattedPhone.length === 10) {
        formattedPhone = '91' + formattedPhone;
      }

      const encoded = encodeURIComponent(message);
      const nativeUrl = `whatsapp://send?phone=${formattedPhone}&text=${encoded}`;
      const webUrl = `https://wa.me/${formattedPhone}?text=${encoded}`;

      const supported = await Linking.canOpenURL(nativeUrl).catch(() => false);
      if (supported) {
        await Linking.openURL(nativeUrl);
        return true;
      } else {
        await Linking.openURL(webUrl);
        return true;
      }
    } catch (err) {
      console.warn('WhatsApp dispatch warning:', err);
      return false;
    }
  }

  /**
   * Directly triggers cellular call
   */
  callContact(phone: string) {
    const clean = phone.replace(/[^0-9+]/g, '');
    if (!clean) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    Linking.openURL(`tel:${clean}`).catch((err) => {
      console.warn('Call error:', err);
    });
  }

  /**
   * Dispatches SMS using native device dialer / SMS client
   */
  sendSMS(phone: string, message: string) {
    const clean = phone.replace(/[^0-9+]/g, '');
    const encoded = encodeURIComponent(message);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Linking.openURL(`sms:${clean}?body=${encoded}`).catch((err) => {
      console.warn('SMS dispatch error:', err);
    });
  }
}

export const escalationService = new EscalationService();
