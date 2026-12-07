// =============================================
// HASS - Contacts Screen
// =============================================

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  RefreshControl,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Card, Button, Input, StatusBadge, EmptyState, Header } from '../../components';
import { Colors, Typography, Spacing, Radius } from '../../theme';
import { supabase } from '../../services/supabase';

interface Contact {
  id: string;
  name: string;
  phone: string;
  type: 'primary' | 'secondary';
  is_verified: boolean;
  has_hass_app: boolean;
}

interface Props {
  navigation?: any;
}

export default function ContactsMainScreen({ navigation }: Props) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);

  // Form
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [contactType, setContactType] = useState<'primary' | 'secondary'>('primary');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadContacts();
  }, []);

  async function loadContacts() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('contacts')
        .select('*')
        .eq('user_id', user.id)
        .order('type', { ascending: false });

      if (error) throw error;
      setContacts(data || []);
    } catch (error) {
      console.error('Load contacts error:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  function openAddModal() {
    setEditingContact(null);
    setName('');
    setPhone('');
    setContactType('primary');
    setModalVisible(true);
  }

  function openEditModal(contact: Contact) {
    setEditingContact(contact);
    setName(contact.name);
    setPhone(contact.phone);
    setContactType(contact.type);
    setModalVisible(true);
  }

  async function handleSave() {
    if (!name.trim() || !phone.trim()) {
      Alert.alert('Error', 'Please fill all fields');
      return;
    }

    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const formattedPhone = phone.startsWith('+') ? phone : `+91${phone.replace(/\D/g, '')}`;

      if (editingContact) {
        const { error } = await supabase
          .from('contacts')
          .update({ name: name.trim(), phone: formattedPhone, type: contactType })
          .eq('id', editingContact.id);
        if (error) throw error;
      } else {
        // Check duplicate locally (UX) — DB also has unique constraint for race conditions
        if (contacts.find(c => c.phone === formattedPhone)) {
          Alert.alert('Duplicate', 'This contact already exists');
          return;
        }
        const { error } = await supabase.from('contacts').insert({
          user_id: user.id,
          name: name.trim(),
          phone: formattedPhone,
          type: contactType,
          is_verified: true,
          has_hass_app: false,
        });
        if (error) {
          // Handle unique constraint violation
          if (error.code === '23505') {
            Alert.alert('Duplicate', 'This contact already exists');
            return;
          }
          throw error;
        }
      }

      setModalVisible(false);
      loadContacts();
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(contact: Contact) {
    Alert.alert('Delete Contact', `Remove ${contact.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const { error } = await supabase.from('contacts').delete().eq('id', contact.id);
          if (error) {
            console.error('Delete failed:', error);
            Alert.alert('Error', 'Failed to delete contact');
            return;
          }
          loadContacts();
        },
      },
    ]);
  }

  function renderContact({ item }: { item: Contact }) {
    return (
      <TouchableOpacity
        style={styles.contactCard}
        onPress={() => openEditModal(item)}
        activeOpacity={0.7}
      >
        <View style={styles.contactLeft}>
          <View style={[
            styles.contactAvatar,
            { backgroundColor: item.type === 'primary' ? Colors.secondary + '25' : Colors.outline + '25' }
          ]}>
            <Text style={styles.avatarText}>
              {item.name.charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={styles.contactInfo}>
            <View style={styles.contactNameRow}>
              <Text style={styles.contactName}>{item.name}</Text>
              {item.type === 'primary' && (
                <View style={styles.primaryBadge}>
                  <Text style={styles.primaryBadgeText}>⭐ PRIMARY</Text>
                </View>
              )}
            </View>
            <Text style={styles.contactPhone}>{item.phone}</Text>
            <View style={styles.contactStatus}>
              {item.is_verified && (
                <View style={styles.statusItem}>
                  <Text style={styles.statusIcon}>✓</Text>
                  <Text style={styles.statusText}>Verified</Text>
                </View>
              )}
              {item.has_hass_app && (
                <View style={styles.statusItem}>
                  <Text style={styles.statusIcon}>📱</Text>
                  <Text style={styles.statusText}>Has HASS</Text>
                </View>
              )}
            </View>
          </View>
        </View>
        <TouchableOpacity onPress={() => handleDelete(item)} style={styles.deleteBtn}>
          <Text style={styles.deleteIcon}>×</Text>
        </TouchableOpacity>
      </TouchableOpacity>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator size="large" color={Colors.secondary} style={styles.loader} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" backgroundColor={Colors.background} />

      <Header
        title="Trusted Circle"
        subtitle={`${contacts.length} contact${contacts.length !== 1 ? 's' : ''}`}
        showBack
        onBackPress={() => navigation?.goBack()}
      />

      {contacts.length === 0 ? (
        <EmptyState
          icon="👥"
          title="No Contacts Yet"
          description="Add trusted contacts who will be notified during emergencies"
          actionLabel="Add First Contact"
          onAction={openAddModal}
        />
      ) : (
        <FlatList
          data={contacts}
          keyExtractor={(item) => item.id}
          renderItem={renderContact}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => { setRefreshing(true); loadContacts(); }}
              tintColor={Colors.secondary}
            />
          }
        />
      )}

      {/* Add Button */}
      <TouchableOpacity style={styles.addButton} onPress={openAddModal}>
        <Text style={styles.addButtonText}>+ Add Contact</Text>
      </TouchableOpacity>

      {/* Add/Edit Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingContact ? 'Edit Contact' : 'Add Contact'}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Text style={styles.modalClose}>×</Text>
              </TouchableOpacity>
            </View>

            <Input
              label="Name"
              placeholder="Contact name"
              value={name}
              onChangeText={setName}
            />
            <Input
              label="Phone"
              placeholder="98765 43210"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
            />

            <Text style={styles.label}>Contact Type</Text>
            <View style={styles.typeSelector}>
              <TouchableOpacity
                style={[
                  styles.typeOption,
                  contactType === 'primary' && styles.typeOptionActive,
                ]}
                onPress={() => setContactType('primary')}
              >
                <Text style={[
                  styles.typeOptionText,
                  contactType === 'primary' && styles.typeOptionTextActive,
                ]}>
                  ⭐ Primary
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.typeOption,
                  contactType === 'secondary' && styles.typeOptionActive,
                ]}
                onPress={() => setContactType('secondary')}
              >
                <Text style={[
                  styles.typeOptionText,
                  contactType === 'secondary' && styles.typeOptionTextActive,
                ]}>
                  📞 Secondary
                </Text>
              </TouchableOpacity>
            </View>

            <Button
              title={saving ? 'Saving...' : editingContact ? 'Update' : 'Add Contact'}
              onPress={handleSave}
              loading={saving}
              disabled={saving}
              fullWidth
              size="large"
              style={styles.saveButton}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  loader: { flex: 1 },
  list: { paddingHorizontal: Spacing.lg, paddingBottom: 100 },
  contactCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceContainer,
    borderRadius: Radius.md,
    padding: Spacing.base,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.outline,
  },
  contactLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  contactAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  avatarText: {
    ...Typography.titleLarge,
    color: Colors.onSurface,
  },
  contactInfo: { flex: 1 },
  contactNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: 2,
  },
  contactName: {
    ...Typography.titleSmall,
    color: Colors.onSurface,
  },
  primaryBadge: {
    backgroundColor: Colors.secondary + '25',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radius.xs,
  },
  primaryBadgeText: {
    ...Typography.labelSmall,
    color: Colors.secondary,
  },
  contactPhone: {
    ...Typography.bodySmall,
    color: Colors.onSurfaceVariant,
    fontFamily: 'monospace',
  },
  contactStatus: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: 4,
  },
  statusItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusIcon: {
    fontSize: 10,
    color: Colors.success,
    marginRight: 4,
  },
  statusText: {
    ...Typography.labelSmall,
    color: Colors.success,
  },
  deleteBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.outline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteIcon: {
    fontSize: 24,
    color: Colors.onSurfaceVariant,
  },
  addButton: {
    position: 'absolute',
    bottom: 24,
    left: Spacing.lg,
    right: Spacing.lg,
    backgroundColor: Colors.secondary,
    borderRadius: Radius.md,
    paddingVertical: Spacing.base,
    alignItems: 'center',
  },
  addButtonText: {
    ...Typography.labelLarge,
    color: Colors.onPrimary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  modalTitle: {
    ...Typography.headlineSmall,
    color: Colors.onSurface,
  },
  modalClose: {
    fontSize: 32,
    color: Colors.onSurfaceVariant,
    width: 48,
    height: 48,
    lineHeight: 48,
    textAlign: 'center',
  },
  label: {
    ...Typography.labelMedium,
    color: Colors.onSurfaceVariant,
    marginBottom: Spacing.sm,
  },
  typeSelector: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  typeOption: {
    flex: 1,
    paddingVertical: Spacing.base,
    alignItems: 'center',
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceContainer,
    borderWidth: 1,
    borderColor: Colors.outline,
  },
  typeOptionActive: {
    backgroundColor: Colors.secondary + '20',
    borderColor: Colors.secondary,
  },
  typeOptionText: {
    ...Typography.labelLarge,
    color: Colors.onSurfaceVariant,
  },
  typeOptionTextActive: {
    color: Colors.secondary,
  },
  saveButton: {
    marginTop: Spacing.sm,
  },
});
