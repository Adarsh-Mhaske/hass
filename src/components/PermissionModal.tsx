// =============================================
// HASS - Permission Modal (Instagram/Snapchat style)
// =============================================

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { Colors, Typography, Spacing, Radius, Shadow } from '../theme';
import { Button } from './Button';

interface Props {
  visible: boolean;
  onRequestPermissions: () => void;
  onDismiss?: () => void;
  loading?: boolean;
}

export function PermissionModal({
  visible,
  onRequestPermissions,
  onDismiss,
  loading = false,
}: Props) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.iconContainer}>
            <Text style={styles.headerEmoji}>🛡️</Text>
          </View>

          <Text style={styles.title}>Emergency Permissions Required</Text>
          <Text style={styles.subtitle}>
            To protect you during an emergency and send your live location to your trusted contacts, HASS needs the following permissions:
          </Text>

          <View style={styles.permissionList}>
            <View style={styles.permissionItem}>
              <View style={styles.badgeIcon}>
                <Text style={styles.emoji}>📍</Text>
              </View>
              <View style={styles.permTextContainer}>
                <Text style={styles.permTitle}>Precise GPS Location</Text>
                <Text style={styles.permDesc}>
                  Allows contacts & emergency services to find your exact live coordinates.
                </Text>
              </View>
            </View>

            <View style={styles.permissionItem}>
              <View style={styles.badgeIcon}>
                <Text style={styles.emoji}>🔔</Text>
              </View>
              <View style={styles.permTextContainer}>
                <Text style={styles.permTitle}>Emergency Notifications</Text>
                <Text style={styles.permDesc}>
                  Receive urgent SOS alerts and safety updates instantly with sound.
                </Text>
              </View>
            </View>
          </View>

          <Button
            title={loading ? 'Requesting...' : 'Allow Permissions'}
            onPress={onRequestPermissions}
            loading={loading}
            fullWidth
            size="large"
            style={styles.actionBtn}
          />

          {onDismiss && (
            <TouchableOpacity style={styles.dismissBtn} onPress={onDismiss}>
              <Text style={styles.dismissText}>Maybe Later</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  card: {
    width: '100%',
    backgroundColor: Colors.surfaceContainer,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    borderWidth: 1.5,
    borderColor: Colors.secondary,
    ...Shadow.large,
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.secondary + '20',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: Spacing.base,
  },
  headerEmoji: {
    fontSize: 32,
  },
  title: {
    ...Typography.headlineSmall,
    color: Colors.onSurface,
    textAlign: 'center',
    marginBottom: Spacing.sm,
    fontWeight: '900',
  },
  subtitle: {
    ...Typography.bodyMedium,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
    marginBottom: Spacing.lg,
    lineHeight: 20,
  },
  permissionList: {
    marginBottom: Spacing.xl,
    gap: Spacing.base,
  },
  permissionItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Colors.background,
    padding: Spacing.base,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.outline,
  },
  badgeIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  emoji: {
    fontSize: 20,
  },
  permTextContainer: {
    flex: 1,
  },
  permTitle: {
    ...Typography.titleSmall,
    color: Colors.onSurface,
    marginBottom: 2,
  },
  permDesc: {
    ...Typography.bodySmall,
    color: Colors.onSurfaceVariant,
    lineHeight: 18,
  },
  actionBtn: {
    marginBottom: Spacing.sm,
  },
  dismissBtn: {
    paddingVertical: Spacing.sm,
    alignItems: 'center',
  },
  dismissText: {
    ...Typography.labelMedium,
    color: Colors.onSurfaceVariant,
  },
});
