// =============================================
// HASS - Safety Incident & Disaster Alert Service
// Real-time Supabase replication, local demo simulation & incident reporting
// =============================================

import { supabase } from './supabase';

export type IncidentType = 'accident' | 'flood' | 'fire' | 'blockage' | 'collapse' | 'other';
export type SeverityLevel = 'critical' | 'high' | 'medium' | 'low';
export type IncidentStatus = 'active' | 'investigating' | 'resolved';

export interface SafetyIncident {
  id: string;
  type: IncidentType;
  title: string;
  description: string;
  latitude: number;
  longitude: number;
  address?: string;
  severity: SeverityLevel;
  status: IncidentStatus;
  is_verified: boolean;
  is_demo: boolean;
  reported_by?: string | null;
  source: 'user_report' | 'official' | 'demo';
  reported_at: string;
  updated_at: string;
}

export interface IncidentFilterOptions {
  type?: IncidentType | 'all';
  severity?: SeverityLevel | 'all';
  status?: IncidentStatus | 'all';
  includeResolved?: boolean;
  showDemo?: boolean;
}

// Meta configuration for incident markers & UI badges
export const INCIDENT_TYPE_CONFIG: Record<
  IncidentType,
  { emoji: string; label: string; color: string; bgColor: string; borderColor: string }
> = {
  accident: {
    emoji: '🚗',
    label: 'Road Accident',
    color: '#EF4444',
    bgColor: 'rgba(239, 68, 68, 0.18)',
    borderColor: '#EF4444',
  },
  flood: {
    emoji: '🌊',
    label: 'Flood & Waterlogging',
    color: '#38BDF8',
    bgColor: 'rgba(56, 189, 248, 0.18)',
    borderColor: '#38BDF8',
  },
  fire: {
    emoji: '🔥',
    label: 'Fire Outbreak',
    color: '#F97316',
    bgColor: 'rgba(249, 115, 22, 0.18)',
    borderColor: '#F97316',
  },
  blockage: {
    emoji: '🚧',
    label: 'Road Blockage',
    color: '#FBBF24',
    bgColor: 'rgba(251, 191, 36, 0.18)',
    borderColor: '#FBBF24',
  },
  collapse: {
    emoji: '🏚️',
    label: 'Building / Debris Collapse',
    color: '#A855F7',
    bgColor: 'rgba(168, 85, 247, 0.18)',
    borderColor: '#A855F7',
  },
  other: {
    emoji: '⚠️',
    label: 'Emergency Alert',
    color: '#E2E8F0',
    bgColor: 'rgba(226, 232, 240, 0.18)',
    borderColor: '#94A3B8',
  },
};

export const SEVERITY_CONFIG: Record<
  SeverityLevel,
  { label: string; badgeBg: string; textColor: string; icon: string }
> = {
  critical: {
    label: 'CRITICAL',
    badgeBg: '#DC2626',
    textColor: '#FFFFFF',
    icon: '🚨',
  },
  high: {
    label: 'HIGH',
    badgeBg: '#EA580C',
    textColor: '#FFFFFF',
    icon: '⚡',
  },
  medium: {
    label: 'MEDIUM',
    badgeBg: '#D97706',
    textColor: '#FFFFFF',
    icon: '⚠️',
  },
  low: {
    label: 'LOW',
    badgeBg: '#059669',
    textColor: '#FFFFFF',
    icon: 'ℹ️',
  },
};

class IncidentService {
  /**
   * Fetch active incidents from Supabase with optional filtering
   */
  async fetchIncidents(filters: IncidentFilterOptions = {}): Promise<SafetyIncident[]> {
    try {
      let query = supabase
        .from('safety_incidents')
        .select('*')
        .order('reported_at', { ascending: false });

      if (filters.type && filters.type !== 'all') {
        query = query.eq('type', filters.type);
      }

      if (filters.severity && filters.severity !== 'all') {
        query = query.eq('severity', filters.severity);
      }

      if (!filters.includeResolved) {
        query = query.neq('status', 'resolved');
      }

      if (filters.showDemo === false) {
        query = query.eq('is_demo', false);
      }

      const { data, error } = await query;
      if (error) {
        console.error('Error fetching safety incidents:', error);
        return [];
      }

      return (data as SafetyIncident[]) || [];
    } catch (err) {
      console.error('Exception fetching safety incidents:', err);
      return [];
    }
  }

  /**
   * Listen to real-time incident insertions, updates, and deletes
   */
  subscribeToIncidents(callback: (payload: any) => void) {
    const channel = supabase
      .channel('public:safety_incidents')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'safety_incidents' },
        (payload) => {
          callback(payload);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }

  /**
   * Submit a new incident report
   */
  async createIncident(incident: {
    type: IncidentType;
    title: string;
    description: string;
    latitude: number;
    longitude: number;
    address?: string;
    severity?: SeverityLevel;
    is_demo?: boolean;
  }): Promise<{ success: boolean; data?: SafetyIncident; error?: string }> {
    try {
      const { data: { user } } = await supabase.auth.getUser();

      const newRecord = {
        type: incident.type,
        title: incident.title.trim(),
        description: incident.description.trim(),
        latitude: incident.latitude,
        longitude: incident.longitude,
        address: incident.address || null,
        severity: incident.severity || 'medium',
        status: 'active',
        is_verified: false,
        is_demo: incident.is_demo || false,
        source: incident.is_demo ? 'demo' : 'user_report',
        reported_by: user?.id || null,
        reported_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await supabase
        .from('safety_incidents')
        .insert(newRecord)
        .select()
        .single();

      if (error) {
        console.error('Failed to create safety incident:', error);
        return { success: false, error: error.message };
      }

      return { success: true, data: data as SafetyIncident };
    } catch (err: any) {
      console.error('Exception creating safety incident:', err);
      return { success: false, error: err.message || 'Unknown error' };
    }
  }

  /**
   * Mark an incident as resolved
   */
  async resolveIncident(id: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('safety_incidents')
        .update({
          status: 'resolved',
          updated_at: new Date().toISOString(),
        })
        .eq('id', id);

      return !error;
    } catch (err) {
      console.error('Exception resolving safety incident:', err);
      return false;
    }
  }

  /**
   * Generate realistic simulated demo incidents surrounding the user's GPS coordinates
   * This is ideal for demonstrations, reviews, and test labs without creating false public alarms
   */
  generateDemoIncidentsAround(userLat: number, userLng: number): SafetyIncident[] {
    const now = Date.now();
    return [
      {
        id: 'demo-1',
        type: 'accident',
        title: 'Multi-Vehicle Collision Reported',
        description: '2 four-wheelers involved in intersection collision. Traffic bottleneck. Emergency ambulances on site.',
        latitude: userLat + 0.0032,
        longitude: userLng + 0.0028,
        address: 'Bypass Highway Circle (Approx 450m away)',
        severity: 'high',
        status: 'active',
        is_verified: true,
        is_demo: true,
        source: 'official',
        reported_at: new Date(now - 8 * 60 * 1000).toISOString(),
        updated_at: new Date(now - 3 * 60 * 1000).toISOString(),
      },
      {
        id: 'demo-2',
        type: 'flood',
        title: 'Severe Road Waterlogging Under Bridge',
        description: 'Underpass flooded with 2.5ft rainwater accumulation. Sedans and two-wheelers getting stuck.',
        latitude: userLat - 0.0041,
        longitude: userLng + 0.0035,
        address: 'Railway Underpass Metro Link (Approx 600m away)',
        severity: 'critical',
        status: 'active',
        is_verified: true,
        is_demo: true,
        source: 'official',
        reported_at: new Date(now - 22 * 60 * 1000).toISOString(),
        updated_at: new Date(now - 10 * 60 * 1000).toISOString(),
      },
      {
        id: 'demo-3',
        type: 'fire',
        title: 'Commercial Building Electrical Fire',
        description: 'Smoke billowing from 2nd floor transformer. Fire department deployed. Area cordoned off.',
        latitude: userLat + 0.0055,
        longitude: userLng - 0.0042,
        address: 'Main Commercial Hub (Approx 850m away)',
        severity: 'high',
        status: 'investigating',
        is_verified: true,
        is_demo: true,
        source: 'official',
        reported_at: new Date(now - 45 * 60 * 1000).toISOString(),
        updated_at: new Date(now - 12 * 60 * 1000).toISOString(),
      },
      {
        id: 'demo-4',
        type: 'blockage',
        title: 'Fallen Tree & Downed Power Lines',
        description: 'Large banyan branch snapped and blocked both lanes. Drivers diverted to service road.',
        latitude: userLat - 0.0025,
        longitude: userLng - 0.0038,
        address: 'Green Avenue Boulevard (Approx 380m away)',
        severity: 'medium',
        status: 'active',
        is_verified: false,
        is_demo: true,
        source: 'user_report',
        reported_at: new Date(now - 15 * 60 * 1000).toISOString(),
        updated_at: new Date(now - 5 * 60 * 1000).toISOString(),
      },
    ];
  }
}

export const incidentService = new IncidentService();
