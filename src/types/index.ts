// =============================================
// HASS - Type Definitions
// =============================================

export interface User {
  id: string;
  phone: string;
  name: string;
  email?: string;
  created_at: string;
}

export interface Contact {
  id: string;
  user_id: string;
  name: string;
  phone: string;
  type: 'primary' | 'secondary';
  is_verified: boolean;
  has_hass_app: boolean;
  hass_device_token?: string;
  created_at: string;
}

export interface SOSEvent {
  id: string;
  user_id: string;
  status: 'active' | 'resolved' | 'cancelled';
  triggered_at: string;
  resolved_at?: string;
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  battery_level?: number;
  is_offline: boolean;
}

export interface LocationUpdate {
  id: string;
  sos_id: string;
  latitude: number;
  longitude: number;
  accuracy: number;
  timestamp: string;
  is_offline: boolean;
}

export interface CheckIn {
  id: string;
  user_id: string;
  scheduled_at: string;
  confirmed_at?: string;
  status: 'pending' | 'confirmed' | 'missed' | 'escalated';
  created_at: string;
}

export interface NotificationRecord {
  id: string;
  sos_id: string;
  contact_id: string;
  type: 'fcm' | 'sms' | 'whatsapp';
  status: 'pending' | 'requested' | 'sent' | 'delivered' | 'failed';
  sent_at?: string;
  delivered_at?: string;
  error_message?: string;
}

export interface SafetyHistory {
  id: string;
  user_id: string;
  event_type: 'sos' | 'check_in' | 'sos_resolved' | 'sos_cancelled';
  title: string;
  description: string;
  latitude?: number;
  longitude?: number;
  created_at: string;
}

// =============================================
// SOS State Machine
// =============================================

export type SOSState =
  | 'idle'
  | 'countdown'
  | 'cancel_window'
  | 'active'
  | 'resolving'
  | 'resolved';

export interface SOSContext {
  state: SOSState;
  eventId?: string;
  startTime?: Date;
  lastLocation?: {
    latitude: number;
    longitude: number;
    accuracy: number;
  };
  contactsNotified: string[];
  offlineQueue: PendingOperation[];
}

export interface PendingOperation {
  id: string;
  type: 'sos_start' | 'sos_cancel' | 'sos_resolve' | 'location_update';
  data: any;
  timestamp: string;
  retryCount: number;
}

// =============================================
// API Response Types
// =============================================

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface AuthResponse {
  user?: User;
  session?: {
    access_token: string;
    refresh_token: string;
    expires_at: number;
  };
}
