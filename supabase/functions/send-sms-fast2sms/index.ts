// =============================================
// Supabase Edge Function: Fast2SMS (India)
// =============================================
// Deploy: supabase functions deploy send-sms-fast2sms
//
// IMPORTANT: Set your API key as environment variable:
//   supabase secrets set FAST2SMS_API_KEY=your_key_here
//
// NOTE: Fast2SMS has deprecated their free tier.
// Consider using Twilio as primary SMS provider.
// =============================================

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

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
function validateConfig(): { valid: boolean; error?: string; httpSmsKey?: string; httpSmsFrom?: string; fast2SmsKey?: string } {
  const httpSmsKey = getEnvVar('HTTPSMS_API_KEY') || undefined;
  const httpSmsFrom = getEnvVar('HTTPSMS_FROM_NUMBER') || undefined;
  const fast2SmsKey = getEnvVar('FAST2SMS_API_KEY') || undefined;

  if (!httpSmsKey && !fast2SmsKey) {
    return { valid: false, error: 'Neither HTTPSMS_API_KEY nor FAST2SMS_API_KEY configured' };
  }
  return { valid: true, httpSmsKey, httpSmsFrom, fast2SmsKey };
}

// Validate Indian phone numbers
function validateIndianPhone(phone: string): { valid: boolean; error?: string; cleanPhone?: string } {
  const cleaned = phone.replace(/\D/g, '');

  // Already has +91 prefix
  if (phone.startsWith('+91')) {
    if (cleaned.length !== 12) {
      return { valid: false, error: 'Invalid Indian phone number' };
    }
    return { valid: true, cleanPhone: cleaned.slice(2) };
  }

  // Plain Indian number (10 digits starting with 6-9)
  if (/^[6-9]\d{9}$/.test(cleaned)) {
    return { valid: true, cleanPhone: cleaned };
  }

  return { valid: false, error: 'Fast2SMS only supports Indian phone numbers (+91 or 10-digit format)' };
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
const RATE_LIMIT_MAX = 20;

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
    if (!configValidation.valid) {
      return new Response(
        JSON.stringify({ success: false, error: configValidation.error }),
        { status: 503, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Parse payload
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

    // Validate Indian phone number
    const phoneValidation = validateIndianPhone(payload.contact_phone);
    if (!phoneValidation.valid || !phoneValidation.cleanPhone) {
      return new Response(
        JSON.stringify({ success: false, error: phoneValidation.error }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const cleanPhone = phoneValidation.cleanPhone;
    const formattedPhone = `+91${cleanPhone}`;

    // Generate Google Maps link
    const mapsLink = payload.location
      ? `https://maps.google.com/?q=${payload.location.latitude},${payload.location.longitude}`
      : 'Location N/A';

    // Sanitize sender name
    const senderName = sanitizeString(payload.sender_name);

    // Compose message
    const message = `SOS: ${senderName} NEEDS HELP!

Location: ${mapsLink}
Time: ${new Date(payload.timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}

Call them NOW! - HASS`;

    let sendSuccess = false;
    let requestId = 'unknown';
    let lastError = '';

    // Route 1: httpSMS (Android SIM Gateway)
    if (configValidation.httpSmsKey && configValidation.httpSmsFrom) {
      console.log(`Sending SOS SMS via httpSMS to ${formattedPhone} from ${configValidation.httpSmsFrom}`);
      try {
        const httpSmsRes = await fetch('https://api.httpsms.com/v1/messages/send', {
          method: 'POST',
          headers: {
            'x-api-key': configValidation.httpSmsKey,
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: JSON.stringify({
            content: message,
            from: configValidation.httpSmsFrom.startsWith('+') ? configValidation.httpSmsFrom : `+${configValidation.httpSmsFrom}`,
            to: formattedPhone,
          }),
          signal: AbortSignal.timeout(15_000),
        });

        const httpSmsData = await httpSmsRes.json();
        console.log('httpSMS SOS response:', JSON.stringify(httpSmsData));

        if (httpSmsRes.ok && (httpSmsData?.status === 'success' || httpSmsData?.data?.id)) {
          sendSuccess = true;
          requestId = httpSmsData?.data?.id || 'httpsms-sent';
        } else {
          lastError = httpSmsData?.message || `httpSMS HTTP ${httpSmsRes.status}`;
          console.warn('httpSMS SOS failed, checking fallback:', lastError);
        }
      } catch (err: any) {
        lastError = `httpSMS exception: ${err.message}`;
        console.warn('httpSMS SOS error:', err.message);
      }
    }

    // Route 2: Fallback to Fast2SMS if not sent and Fast2SMS key is present
    if (!sendSuccess && configValidation.fast2SmsKey) {
      console.log(`Sending SOS SMS via Fast2SMS to: ${cleanPhone}`);
      try {
        const response = await fetch('https://www.fast2sms.com/dev/bulkV2', {
          method: 'POST',
          headers: {
            'authorization': configValidation.fast2SmsKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            route: 'v3',
            sender_id: 'HASS',
            message: message,
            language: 'english',
            numbers: cleanPhone,
          }),
          signal: AbortSignal.timeout(15_000),
        });

        const result = await response.json();
        console.log('Fast2SMS SOS response:', JSON.stringify(result));

        const hasErrors = Array.isArray(result.errors) && result.errors.length > 0;
        if (result.return && !hasErrors) {
          sendSuccess = true;
          requestId = result.request_id || 'fast2sms-sent';
        } else {
          lastError = hasErrors ? `Fast2SMS partial failure: ${result.errors.join(', ')}` : (result.message || 'Fast2SMS API error');
        }
      } catch (err: any) {
        lastError = `Fast2SMS exception: ${err.message}`;
      }
    }

    const supabaseUrl = getEnvVar('SUPABASE_URL');
    const supabaseKey = getEnvVar('SUPABASE_SERVICE_ROLE_KEY');

    if (!sendSuccess) {
      console.error('All SMS routes failed for SOS:', lastError);

      if (supabaseUrl && supabaseKey) {
        await insertNotificationRecord(
          supabaseUrl,
          supabaseKey,
          payload.sos_id,
          payload.contact_id,
          'sms',
          'failed',
          lastError || 'SMS dispatch failed'
        );
      }

      return new Response(
        JSON.stringify({
          success: false,
          error: lastError || 'SMS dispatch failed',
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Record successful notification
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
        request_id: requestId,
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
