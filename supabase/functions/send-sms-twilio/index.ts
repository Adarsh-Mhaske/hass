// =============================================
// Supabase Edge Function: Twilio SMS
// =============================================
// Deploy: supabase functions deploy send-sms-twilio
//
// IMPORTANT: This function uses environment variables.
// Set secrets using:
//   supabase secrets set TWILIO_ACCOUNT_SID=your_value
//   supabase secrets set TWILIO_AUTH_TOKEN=your_value
//   supabase secrets set TWILIO_FROM_NUMBER=your_value
// =============================================

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

// Environment variables with graceful handling
const getEnvVar = (name: string): string | null => Deno.env.get(name);

interface SOSPayload {
  sos_id: string;
  contact_id: string;
  contact_phone: string;
  sender_name: string;
  location: {
    latitude: number;
    longitude: number;
    accuracy: number;
  } | null;
  timestamp: string;
}

// Validate required environment configuration
function validateConfig(): { valid: boolean; error?: string; credentials?: { sid: string; token: string; from: string } } {
  const accountSid = getEnvVar('TWILIO_ACCOUNT_SID');
  const authToken = getEnvVar('TWILIO_AUTH_TOKEN');
  const fromNumber = getEnvVar('TWILIO_FROM_NUMBER');

  if (!accountSid) {
    return { valid: false, error: 'TWILIO_ACCOUNT_SID not configured' };
  }
  if (!authToken) {
    return { valid: false, error: 'TWILIO_AUTH_TOKEN not configured' };
  }
  if (!fromNumber) {
    return { valid: false, error: 'TWILIO_FROM_NUMBER not configured' };
  }
  return { valid: true, credentials: { sid: accountSid, token: authToken, from: fromNumber } };
}

// Validate phone number (E.164 format)
function validatePhone(phone: string): { valid: boolean; error?: string } {
  const cleaned = phone.replace(/[\s\-()]/g, '');
  const e164Regex = /^\+?[1-9]\d{6,14}$/;
  if (!e164Regex.test(cleaned)) {
    return { valid: false, error: 'Invalid phone number format' };
  }
  return { valid: true };
}

// Sanitize user input for messages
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

// Simple rate limiter using in-memory Map (per-function-instance, not persistent)
const rateLimitMap = new Map<string, { count: number; windowStart: number }>();
const RATE_LIMIT_WINDOW = 60_000; // 1 minute
const RATE_LIMIT_MAX = 20; // max 20 SMS per user per minute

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
    if (!configValidation.valid || !configValidation.credentials) {
      return new Response(
        JSON.stringify({ success: false, error: configValidation.error }),
        { status: 503, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const { sid, token, from } = configValidation.credentials;

    // Parse and validate payload
    let payload: SOSPayload;
    try {
      payload = await req.json();
    } catch {
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid JSON payload' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Validate required fields
    if (!payload.contact_phone) {
      return new Response(
        JSON.stringify({ success: false, error: 'contact_phone is required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (!payload.sos_id) {
      return new Response(
        JSON.stringify({ success: false, error: 'sos_id is required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (!payload.sender_name || payload.sender_name.trim().length === 0) {
      return new Response(
        JSON.stringify({ success: false, error: 'sender_name is required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Validate phone number
    const phoneValidation = validatePhone(payload.contact_phone);
    if (!phoneValidation.valid) {
      return new Response(
        JSON.stringify({ success: false, error: phoneValidation.error }),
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

    // Generate Google Maps link
    const mapsLink = payload.location
      ? `https://maps.google.com/?q=${payload.location.latitude},${payload.location.longitude}`
      : 'Location unavailable';

    // Sanitize sender name for message
    const senderName = sanitizeString(payload.sender_name);

    // Compose message
    const message = `EMERGENCY ALERT

${senderName} has triggered an SOS.

Live Location: ${mapsLink}
Time: ${new Date(payload.timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}

Open HASS app or call them immediately.

- HASS Safety System`;

    // Send via Twilio
    const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`;

    const formData = new URLSearchParams();
    formData.append('To', payload.contact_phone);
    formData.append('From', from);
    formData.append('Body', message);

    const authHeader = btoa(`${sid}:${token}`);

    const response = await fetch(twilioUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${authHeader}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData.toString(),
      signal: AbortSignal.timeout(15_000), // 15s timeout
    });

    // Retry transient 5xx errors with exponential backoff — a 503 must not silently lose an emergency SMS
    if (!response.ok && response.status >= 500) {
      const MAX_RETRIES = 2;
      let retryResponse = response;
      for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
        await new Promise((r) => setTimeout(r, 1000 * attempt));
        retryResponse = await fetch(twilioUrl, {
          method: 'POST',
          headers: {
            'Authorization': `Basic ${authHeader}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: formData.toString(),
          signal: AbortSignal.timeout(15_000),
        });
        if (retryResponse.ok) break;
      }
      const result = await retryResponse.json();
      if (!retryResponse.ok) {
        console.error('Twilio error after retry:', result);
        const supabaseUrl = getEnvVar('SUPABASE_URL');
        const supabaseKey = getEnvVar('SUPABASE_SERVICE_ROLE_KEY');
        if (supabaseUrl && supabaseKey) {
          await insertNotificationRecord(
            supabaseUrl,
            supabaseKey,
            payload.sos_id,
            payload.contact_id,
            'sms',
            'failed',
            result.message || 'Twilio request failed after retry'
          );
        }
        return new Response(
          JSON.stringify({ success: false, error: result.message || 'Twilio send failed' }),
          { status: 502, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({ success: true, message_sid: result.sid, status: result.status }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const result = await response.json();

    if (!response.ok) {
      console.error('Twilio error:', result);

      // Record failed notification
      const supabaseUrl = getEnvVar('SUPABASE_URL');
      const supabaseKey = getEnvVar('SUPABASE_SERVICE_ROLE_KEY');

      if (supabaseUrl && supabaseKey) {
        await insertNotificationRecord(
          supabaseUrl,
          supabaseKey,
          payload.sos_id,
          payload.contact_id,
          'sms',
          'failed',
          result.message || 'Twilio API error'
        );
      }

      return new Response(
        JSON.stringify({
          success: false,
          error: result.message || 'Twilio SMS failed',
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Record successful notification
    const supabaseUrl = getEnvVar('SUPABASE_URL');
    const supabaseKey = getEnvVar('SUPABASE_SERVICE_ROLE_KEY');

    if (supabaseUrl && supabaseKey) {
      await insertNotificationRecord(
        supabaseUrl,
        supabaseKey,
        payload.sos_id,
        payload.contact_id,
        'sms',
        'sent'
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        sid: result.sid,
        status: result.status,
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      }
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
