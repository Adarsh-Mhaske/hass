// =============================================
// Supabase Edge Function: FCM Push Notification
// =============================================
// Deploy: supabase functions deploy send-fcm-push
//
// Set secret:
//   supabase secrets set FCM_SERVER_KEY=your_fcm_server_key
// =============================================

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const getEnvVar = (name: string): string | null => Deno.env.get(name);

interface FCMPayload {
  token: string;
  sosId: string;
  location: {
    latitude: number;
    longitude: number;
    accuracy: number;
  } | null;
  senderName: string;
  timestamp: string;
}

// Validate required environment configuration
function validateConfig(): { valid: boolean; error?: string; serverKey?: string } {
  const serverKey = getEnvVar('FCM_SERVER_KEY');
  if (!serverKey) {
    return { valid: false, error: 'FCM_SERVER_KEY not configured' };
  }
  return { valid: true, serverKey };
}

// Validate FCM token format (basic check)
function validateFCMToken(token: string): boolean {
  // FCM tokens are typically 140+ characters
  return !!(token && token.length >= 100 && token.length <= 4000);
}

// Sanitize user input
function sanitizeString(input: string | undefined | null): string {
  if (!input) return 'Unknown';
  return input.replace(/[<>]/g, '').trim().slice(0, 100);
}

// Insert notification record with error handling
async function insertNotificationRecord(
  supabaseUrl: string,
  supabaseKey: string,
  sosId: string,
  contactId: string,
  type: string,
  status: string,
  errorMessage?: string
): Promise<boolean> {
  try {
    const response = await fetch(`${supabaseUrl}/rest/v1/notification_records`, {
      method: 'POST',
      headers: {
        'apikey': supabaseKey,
        'Authorization': `Bearer ${supabaseKey}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=representation'
      },
      body: JSON.stringify({
        sos_id: sosId,
        contact_id: contactId,
        type,
        status,
        sent_at: status === 'sent' ? new Date().toISOString() : null,
        error_message: errorMessage || null,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Failed to insert notification record:', errorText);
      return false;
    }
    return true;
  } catch (error) {
    console.error('Database error:', error);
    return false;
  }
}

// Get contact ID from FCM token
async function getContactIdFromToken(
  supabaseUrl: string,
  supabaseKey: string,
  token: string
): Promise<string | null> {
  try {
    // First, find the user_id for this FCM token
    const deviceResponse = await fetch(
      `${supabaseUrl}/rest/v1/device_tokens?fcm_token=eq.${encodeURIComponent(token)}&select=user_id`,
      {
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
        },
      }
    );

    if (!deviceResponse.ok) {
      console.error('Failed to query device_tokens');
      return null;
    }

    const deviceData = await deviceResponse.json();
    const userId = deviceData[0]?.user_id;

    if (!userId) {
      console.error('No user found for FCM token');
      return null;
    }

    // Then find the contact with this FCM token
    const contactResponse = await fetch(
      `${supabaseUrl}/rest/v1/contacts?user_id=eq.${userId}&hass_device_token=eq.${encodeURIComponent(token)}&select=id`,
      {
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
        },
      }
    );

    if (!contactResponse.ok) {
      console.error('Failed to query contacts');
      return null;
    }

    const contactData = await contactResponse.json();
    return contactData[0]?.id || null;
  } catch (error) {
    console.error('Error getting contact ID:', error);
    return null;
  }
}

// Map FCM error codes to user-friendly messages
function getFCMErrorMessage(errorCode: string): string {
  const errorMap: Record<string, string> = {
    'UNREGISTERED': 'App not installed or token expired',
    'INVALID_ARGUMENT': 'Invalid push token',
    'UNAVAILABLE': 'FCM service temporarily unavailable',
    'INTERNAL': 'FCM internal server error',
    'QUOTA_EXCEEDED': 'FCM quota exceeded',
    'SENDER_ID_MISMATCH': 'Sender ID mismatch',
  };
  return errorMap[errorCode] || `FCM error: ${errorCode}`;
}

// Verify caller has a valid Supabase JWT
async function verifyAuth(req: Request): Promise<{ valid: boolean; userId?: string; error?: string }> {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { valid: false, error: 'Unauthorized: missing Authorization header' };
  }
  const token = authHeader.slice(7);
  const supabaseUrl = getEnvVar('SUPABASE_URL');
  const supabaseKey = getEnvVar('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !supabaseKey) {
    return { valid: false, error: 'Server misconfiguration' };
  }
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const verifyRes = await fetch(`${supabaseUrl}/auth/v1/userinfo`, {
      headers: { 'Authorization': `Bearer ${token}`, 'apikey': supabaseKey },
      signal: controller.signal as any,
    });
    clearTimeout(timeout);
    if (!verifyRes.ok) return { valid: false, error: 'Unauthorized: invalid token' };
    const user = await verifyRes.json();
    return { valid: true, userId: user.id };
  } catch {
    return { valid: false, error: 'Unauthorized: token verification failed' };
  }
}

// Simple rate limiter
const rateLimitMap = new Map<string, { count: number; windowStart: number }>();
const RATE_LIMIT_WINDOW = 60_000;
const RATE_LIMIT_MAX = 30;

function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(userId);
  if (!entry || now - entry.windowStart > RATE_LIMIT_WINDOW) {
    rateLimitMap.set(userId, { count: 1, windowStart: now });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX) return false;
  entry.count++;
  return true;
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      }
    });
  }

  // Auth check
  const auth = await verifyAuth(req);
  if (!auth.valid) {
    return new Response(JSON.stringify({ success: false, error: auth.error }), {
      status: 401, headers: { 'Content-Type': 'application/json' }
    });
  }

  // Rate limit check
  if (!checkRateLimit(auth.userId!)) {
    return new Response(JSON.stringify({ success: false, error: 'Rate limit exceeded. Try again in a minute.' }), {
      status: 429, headers: { 'Content-Type': 'application/json' }
    });
  }

  try {
    // Validate configuration
    const configValidation = validateConfig();
    if (!configValidation.valid || !configValidation.serverKey) {
      return new Response(
        JSON.stringify({ success: false, error: configValidation.error }),
        { status: 503, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Parse payload
    let payload: FCMPayload;
    try {
      payload = await req.json();
    } catch {
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid JSON payload' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Validate required fields
    if (!payload.token) {
      return new Response(
        JSON.stringify({ success: false, error: 'token is required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (!payload.sosId) {
      return new Response(
        JSON.stringify({ success: false, error: 'sosId is required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (!payload.senderName || payload.senderName.trim().length === 0) {
      return new Response(
        JSON.stringify({ success: false, error: 'senderName is required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Validate FCM token
    if (!validateFCMToken(payload.token)) {
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid FCM token format' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Validate location if provided
    if (payload.location) {
      if (
        typeof payload.location.latitude !== 'number' ||
        typeof payload.location.longitude !== 'number' ||
        payload.location.latitude < -90 || payload.location.latitude > 90 ||
        payload.location.longitude < -180 || payload.location.longitude > 180
      ) {
        return new Response(
          JSON.stringify({ success: false, error: 'Invalid location coordinates' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }
    }

    const mapsLink = payload.location
      ? `https://maps.google.com/?q=${payload.location.latitude},${payload.location.longitude}`
      : 'Location unavailable';

    const senderName = sanitizeString(payload.senderName);

    // Safe location data for FCM payload
    const locationData = payload.location
      ? JSON.stringify({
          latitude: payload.location.latitude,
          longitude: payload.location.longitude,
          accuracy: payload.location.accuracy,
        })
      : null;

    const fcmPayload = {
      to: payload.token,
      priority: 'high',
      notification: {
        title: 'EMERGENCY SOS',
        body: `${senderName} needs help! Tap to view live location.`,
        sound: 'alert',
        'click_action': 'OPEN_SOS_MAP',
        tag: `sos_${payload.sosId}`,
        color: '#EC4899',
      },
      data: {
        type: 'sos',
        sosId: payload.sosId,
        location: locationData,
        timestamp: payload.timestamp,
        mapsLink,
        senderName,
      },
      android: {
        priority: 'high',
        notification: {
          sound: 'alert',
          channel_id: 'hass_emergency',
          vibration_pattern: [0, 500, 250, 500, 250, 500, 250, 500],
          priority: 'max',
          default_vibrate_timings: false,
          notification_priority: 'PRIORITY_MAX',
        },
      },
      webpush: {
        headers: {
          Urgency: 'high',
        },
      },
    };

    const response = await fetch('https://fcm.googleapis.com/fcm/send', {
      method: 'POST',
      headers: {
        'Authorization': `key=${configValidation.serverKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(fcmPayload),
      signal: AbortSignal.timeout(15_000), // 15s timeout
    });

    const result = await response.json();

    // Check for FCM-specific failures
    if (result.failure && result.failure > 0) {
      const errorInfo = result.results?.[0]?.error;
      const errorMessage = getFCMErrorMessage(errorInfo);

      console.error('FCM error:', errorInfo, result);

      // Record failed notification
      const supabaseUrl = getEnvVar('SUPABASE_URL');
      const supabaseKey = getEnvVar('SUPABASE_SERVICE_ROLE_KEY');

      if (supabaseUrl && supabaseKey) {
        const contactId = await getContactIdFromToken(supabaseUrl, supabaseKey, payload.token);
        if (contactId) {
          await insertNotificationRecord(
            supabaseUrl,
            supabaseKey,
            payload.sosId,
            contactId,
            'fcm',
            'failed',
            errorMessage
          );
        }
      }

      return new Response(
        JSON.stringify({
          success: false,
          error: errorMessage,
          errorCode: errorInfo,
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Record successful notification
    const supabaseUrl = getEnvVar('SUPABASE_URL');
    const supabaseKey = getEnvVar('SUPABASE_SERVICE_ROLE_KEY');

    if (supabaseUrl && supabaseKey) {
      const contactId = await getContactIdFromToken(supabaseUrl, supabaseKey, payload.token);
      if (contactId) {
        await insertNotificationRecord(
          supabaseUrl,
          supabaseKey,
          payload.sosId,
          contactId,
          'fcm',
          'sent'
        );
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        message_id: result.message_id,
      }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Function error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: 'Internal server error',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
});
