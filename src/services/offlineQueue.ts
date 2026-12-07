// =============================================
// HASS - Offline Queue Service (Production-Ready)
// =============================================

import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { supabase } from './supabase';

// Types inline (avoid import issues)
export interface PendingOperation {
  id: string;
  type: 'sos_start' | 'sos_cancel' | 'sos_resolve' | 'location_update';
  data: Record<string, any>;
  timestamp: string;
  retryCount: number;
  lastAttemptAt?: string;
  expiresAt?: string;
}

const OFFLINE_QUEUE_KEY = 'hass_offline_queue';
const MAX_QUEUE_SIZE = 500;
const MAX_RETRY_COUNT = 5;
const QUEUE_ITEM_TTL_DAYS = 7;

// Exponential backoff delays in ms
const BACKOFF_DELAYS = [1000, 5000, 15000, 60000, 300000]; // 1s, 5s, 15s, 60s, 5min

class OfflineQueueService {
  private isOnline: boolean = true;
  private isSyncing: boolean = false;
  private listeners: Set<(isOnline: boolean) => void> = new Set();
  private netInfoUnsubscribe: (() => void) | null = null;
  private syncTimeoutId: ReturnType<typeof setTimeout> | null = null;
  private connectivityCheckInterval: ReturnType<typeof setInterval> | null = null;
  private backupConnectivityInterval: ReturnType<typeof setInterval> | null = null;
  private deduplicationCache: Set<string> = new Set();

  constructor() {
    this.initNetworkListener();
    this.loadDeduplicationCache();
  }

  // =============================================
  // Network Status
  // =============================================

  private async initNetworkListener() {
    try {
      // Use NetInfo for accurate connectivity detection
      this.netInfoUnsubscribe = NetInfo.addEventListener((state) => {
        this.handleNetworkChange(state.isConnected, state.isInternetReachable);
      });

      // Initial check
      const netState = await NetInfo.fetch();
      this.handleNetworkChange(netState.isConnected, netState.isInternetReachable);

      // Backup polling - check actual Supabase connectivity (stored in ref for cleanup)
      this.connectivityCheckInterval = setInterval(() => this.checkConnectivity(), 30000);
    } catch (error) {
      console.error('Failed to init network listener:', error);
      // Fallback to polling approach
      this.backupConnectivityInterval = setInterval(() => this.checkConnectivity(), 10000);
    }
  }

  private handleNetworkChange(isConnected: boolean | null, isInternetReachable: boolean | null) {
    const wasOnline = this.isOnline;
    this.isOnline = !!isConnected && isInternetReachable !== false;

    if (wasOnline !== this.isOnline) {
      console.log(`Network status changed: ${this.isOnline ? 'online' : 'offline'}`);
      this.notifyListeners();

      if (this.isOnline) {
        this.scheduleSync(0);
      }
    }
  }

  private async checkConnectivity() {
    try {
      // Verify actual Supabase connectivity, not just network
      const netInfo = await NetInfo.fetch();

      if (!netInfo.isConnected) {
        if (this.isOnline) {
          this.isOnline = false;
          this.notifyListeners();
        }
        return;
      }

      // Test with a lightweight Supabase query
      const startTime = Date.now();
      const { error } = await supabase.from('users').select('id').limit(1).maybeSingle();
      const responseTime = Date.now() - startTime;

      const isActuallyOnline = !error && responseTime < 10000;
      const wasOnline = this.isOnline;

      this.isOnline = isActuallyOnline;

      if (wasOnline !== this.isOnline) {
        console.log(`Supabase connectivity changed: ${this.isOnline ? 'online' : 'offline'}`);
        this.notifyListeners();
        if (this.isOnline) {
          this.scheduleSync(0);
        }
      }
    } catch (error) {
      if (this.isOnline) {
        console.log('Connectivity check failed, marking offline');
        this.isOnline = false;
        this.notifyListeners();
      }
    }
  }

  private scheduleSync(delayMs: number) {
    if (this.syncTimeoutId) {
      clearTimeout(this.syncTimeoutId);
    }
    this.syncTimeoutId = setTimeout(() => this.processQueue(), delayMs);
  }

  private notifyListeners() {
    this.listeners.forEach((listener) => {
      try {
        listener(this.isOnline);
      } catch (error) {
        console.error('Listener error:', error);
      }
    });
  }

  public addListener(callback: (isOnline: boolean) => void) {
    this.listeners.add(callback);
    // Immediately notify of current state
    try {
      callback(this.isOnline);
    } catch (error) {
      console.error('Initial listener callback error:', error);
    }
    return () => this.listeners.delete(callback);
  }

  public getIsOnline(): boolean {
    return this.isOnline;
  }

  // =============================================
  // Queue Operations
  // =============================================

  async add(operation: { type: PendingOperation['type']; data: Record<string, any> }): Promise<boolean> {
    try {
      // Check for duplicates
      if (this.isDuplicateSync(operation.type, operation.data)) {
        console.warn('Duplicate operation detected, skipping:', operation.type);
        return false;
      }

      const queue = await this.getQueue();

      // Enforce max queue size (remove oldest failed items)
      if (queue.length >= MAX_QUEUE_SIZE) {
        console.warn('Queue at max size, removing oldest items');
        queue.sort((a, b) => (a.timestamp || '').localeCompare(b.timestamp || ''));
        queue.splice(0, Math.floor(MAX_QUEUE_SIZE * 0.2)); // Remove 20% oldest
      }

      const fullOperation: PendingOperation = {
        ...operation,
        id: this.generateOperationId(),
        timestamp: new Date().toISOString(),
        retryCount: 0,
        expiresAt: new Date(Date.now() + QUEUE_ITEM_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString(),
      };

      queue.push(fullOperation);
      await AsyncStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));

      // Add to deduplication cache
      this.addToDeduplicationCache(operation.type, operation.data);

      console.log('Operation queued:', operation.type, fullOperation.id);

      // Try to process immediately if online
      if (this.isOnline) {
        this.scheduleSync(100);
      }

      return true;
    } catch (error) {
      console.error('Failed to add to queue:', error);
      return false;
    }
  }

  async getQueue(): Promise<PendingOperation[]> {
    try {
      const data = await AsyncStorage.getItem(OFFLINE_QUEUE_KEY);
      if (!data) return [];

      const queue: PendingOperation[] = JSON.parse(data);

      // Filter out expired items
      const now = Date.now();
      const validQueue = queue.filter((op) => {
        if (!op.expiresAt) return true;
        return new Date(op.expiresAt).getTime() > now;
      });

      // Save back if we removed expired items
      if (validQueue.length !== queue.length) {
        await AsyncStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(validQueue));
        console.log(`Removed ${queue.length - validQueue.length} expired queue items`);
      }

      return validQueue;
    } catch (error) {
      console.error('Failed to get queue:', error);
      return [];
    }
  }

  async remove(id: string): Promise<void> {
    try {
      const queue = await this.getQueue();
      const filtered = queue.filter((op) => op.id !== id);
      await AsyncStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(filtered));
    } catch (error) {
      console.error('Failed to remove from queue:', error);
    }
  }

  async clear(): Promise<void> {
    try {
      await AsyncStorage.removeItem(OFFLINE_QUEUE_KEY);
      this.deduplicationCache.clear();
      await AsyncStorage.removeItem('hass_dedup_cache');
    } catch (error) {
      console.error('Failed to clear queue:', error);
    }
  }

  // =============================================
  // Sync Operations
  // =============================================

  async processQueue(): Promise<void> {
    if (this.isSyncing) {
      console.log('Queue sync already in progress');
      return;
    }

    if (!this.isOnline) {
      console.log('Offline, skipping queue processing');
      return;
    }

    this.isSyncing = true;
    console.log('Processing offline queue...');

    try {
      const queue = await this.getQueue();
      const failedOperations: PendingOperation[] = [];

      // Process operations in order (FIFO)
      for (const operation of queue) {
        // Skip if too many retries
        if (operation.retryCount >= MAX_RETRY_COUNT) {
          console.warn('Operation exceeded max retries, removing:', operation.type, operation.id);
          continue;
        }

        // Skip if backoff time hasn't elapsed
        if (operation.lastAttemptAt) {
          const backoffIndex = Math.min(operation.retryCount, BACKOFF_DELAYS.length - 1);
          const requiredDelay = BACKOFF_DELAYS[backoffIndex];
          const timeSinceLastAttempt = Date.now() - new Date(operation.lastAttemptAt).getTime();

          if (timeSinceLastAttempt < requiredDelay) {
            failedOperations.push(operation);
            continue;
          }
        }

        try {
          const success = await this.processOperation(operation);

          if (success) {
            await this.remove(operation.id);
            console.log('Operation processed successfully:', operation.type, operation.id);
          } else {
            operation.retryCount++;
            operation.lastAttemptAt = new Date().toISOString();

            if (operation.retryCount < MAX_RETRY_COUNT) {
              failedOperations.push(operation);
            } else {
              console.warn('Operation failed after max retries:', operation.type, operation.id);
            }
          }
        } catch (error) {
          console.error('Failed to process operation:', operation.type, error);
          operation.retryCount++;
          operation.lastAttemptAt = new Date().toISOString();

          if (operation.retryCount < MAX_RETRY_COUNT) {
            failedOperations.push(operation);
          }
        }
      }

      // Save failed operations back to queue
      if (failedOperations.length > 0) {
        await AsyncStorage.setItem(
          OFFLINE_QUEUE_KEY,
          JSON.stringify(failedOperations)
        );

        // Schedule next sync attempt
        const nextDelay = this.calculateNextSyncDelay(failedOperations);
        this.scheduleSync(nextDelay);
      }

      console.log('Queue processing complete. Remaining:', failedOperations.length);
    } catch (error) {
      console.error('Queue processing error:', error);
    } finally {
      this.isSyncing = false;
    }
  }

  private calculateNextSyncDelay(failedOps: PendingOperation[]): number {
    if (failedOps.length === 0) return 0;

    const maxRetries = Math.max(...failedOps.map(op => op.retryCount));
    const backoffIndex = Math.min(maxRetries, BACKOFF_DELAYS.length - 1);
    return BACKOFF_DELAYS[backoffIndex];
  }

  private async processOperation(operation: PendingOperation): Promise<boolean> {
    switch (operation.type) {
      case 'sos_start':
        return await this.syncSOSStart(operation);
      case 'sos_cancel':
        return await this.syncSOSCancel(operation);
      case 'sos_resolve':
        return await this.syncSOSResolve(operation);
      case 'location_update':
        return await this.syncLocationUpdate(operation);
      default:
        console.warn('Unknown operation type:', operation.type);
        return true; // Remove unknown operations
    }
  }

  private async syncSOSStart(operation: PendingOperation): Promise<boolean> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        console.error('No authenticated user for SOS sync');
        return false;
      }

      // Validate required data
      if (!operation.data.latitude || !operation.data.longitude) {
        console.error('SOS start missing location data');
        return true; // Remove invalid operation
      }

      const { error } = await supabase.from('sos_events').insert({
        user_id: user.id,
        status: 'active',
        triggered_at: operation.data.timestamp,
        latitude: operation.data.latitude,
        longitude: operation.data.longitude,
        accuracy: operation.data.accuracy,
        is_offline: true,
      });

      if (error) {
        console.error('SOS sync error:', error);
        return false;
      }

      return true;
    } catch (error) {
      console.error('Sync SOS start error:', error);
      return false;
    }
  }

  private async syncSOSCancel(operation: PendingOperation): Promise<boolean> {
    try {
      if (!operation.data.sos_id) {
        console.error('SOS cancel missing sos_id');
        return true;
      }

      const { error } = await supabase
        .from('sos_events')
        .update({
          status: 'cancelled',
          resolved_at: new Date().toISOString()
        })
        .eq('id', operation.data.sos_id);

      if (error) {
        console.error('SOS cancel error:', error);
        return false;
      }

      return true;
    } catch (error) {
      console.error('Sync SOS cancel error:', error);
      return false;
    }
  }

  private async syncSOSResolve(operation: PendingOperation): Promise<boolean> {
    try {
      if (!operation.data.sos_id) {
        console.error('SOS resolve missing sos_id');
        return true;
      }

      const { error } = await supabase
        .from('sos_events')
        .update({
          status: 'resolved',
          resolved_at: new Date().toISOString()
        })
        .eq('id', operation.data.sos_id);

      if (error) {
        console.error('SOS resolve error:', error);
        return false;
      }

      return true;
    } catch (error) {
      console.error('Sync SOS resolve error:', error);
      return false;
    }
  }

  private async syncLocationUpdate(operation: PendingOperation): Promise<boolean> {
    try {
      if (!operation.data.sos_id ||
          !operation.data.latitude ||
          !operation.data.longitude) {
        console.error('Location update missing required data');
        return true; // Remove invalid operation
      }

      const { error } = await supabase.from('location_updates').insert({
        sos_id: operation.data.sos_id,
        latitude: operation.data.latitude,
        longitude: operation.data.longitude,
        accuracy: operation.data.accuracy,
        timestamp: operation.data.timestamp,
        is_offline: true,
      });

      if (error) {
        console.error('Location sync error:', error);
        return false;
      }

      return true;
    } catch (error) {
      console.error('Sync location update error:', error);
      return false;
    }
  }

  // =============================================
  // Duplicate Protection
  // =============================================

  private generateOperationId(): string {
    return `${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }

  private getDeduplicationKey(type: string, data: Record<string, any>): string {
    // Per-type keying: cancel/resolve must dedupe on sos_id alone (no lat/lon);
    // location_update dedupes on sos_id + timestamp;
    // sos_start dedupes on user (not exact location, so retries aren't dropped).
    if (type === 'sos_cancel' || type === 'sos_resolve') {
      return JSON.stringify({ type, sos_id: data.sos_id });
    }
    if (type === 'location_update') {
      return JSON.stringify({ type, sos_id: data.sos_id, timestamp: data.timestamp });
    }
    return JSON.stringify({ type, user_id: data.user_id });
  }

  private isDuplicateSync(type: string, data: Record<string, any>): boolean {
    const key = this.getDeduplicationKey(type, data);
    return this.deduplicationCache.has(key);
  }

  private addToDeduplicationCache(type: string, data: Record<string, any>): void {
    const key = this.getDeduplicationKey(type, data);
    this.deduplicationCache.add(key);

    // Limit cache size to prevent memory issues
    if (this.deduplicationCache.size > 100) {
      const itemsToRemove = Array.from(this.deduplicationCache).slice(0, 20);
      itemsToRemove.forEach(item => this.deduplicationCache.delete(item));
    }

    // Persist to storage
    this.saveDeduplicationCache();
  }

  private async loadDeduplicationCache(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem('hass_dedup_cache');
      if (data) {
        const items = JSON.parse(data);
        items.forEach((item: string) => this.deduplicationCache.add(item));
      }
    } catch (error) {
      console.error('Failed to load dedup cache:', error);
    }
  }

  private async saveDeduplicationCache(): Promise<void> {
    try {
      const items = Array.from(this.deduplicationCache);
      await AsyncStorage.setItem('hass_dedup_cache', JSON.stringify(items));
    } catch (error) {
      console.error('Failed to save dedup cache:', error);
    }
  }

  public isDuplicate(operation: PendingOperation): boolean {
    return this.isDuplicateSync(operation.type, operation.data);
  }

  // =============================================
  // Manual Controls
  // =============================================

  public async forceSync(): Promise<void> {
    if (this.isSyncing) return;
    await this.processQueue();
  }

  public async getQueueStats(): Promise<{
    total: number;
    byType: Record<string, number>;
    oldestTimestamp: string | null;
  }> {
    const queue = await this.getQueue();
    const byType: Record<string, number> = {};

    queue.forEach(op => {
      byType[op.type] = (byType[op.type] || 0) + 1;
    });

    const sorted = [...queue].sort((a, b) =>
      (a.timestamp || '').localeCompare(b.timestamp || '')
    );

    return {
      total: queue.length,
      byType,
      oldestTimestamp: sorted[0]?.timestamp || null,
    };
  }

  // Cleanup method for app shutdown
  public destroy(): void {
    if (this.netInfoUnsubscribe) {
      this.netInfoUnsubscribe();
    }
    if (this.syncTimeoutId) {
      clearTimeout(this.syncTimeoutId);
    }
    if (this.connectivityCheckInterval) {
      clearInterval(this.connectivityCheckInterval);
    }
    if (this.backupConnectivityInterval) {
      clearInterval(this.backupConnectivityInterval);
    }
    this.listeners.clear();
  }
}

export const offlineQueue = new OfflineQueueService();
