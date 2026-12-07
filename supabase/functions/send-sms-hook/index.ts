// =============================================
// Supabase Auth Hook: Send SMS (Fast2SMS)
// =============================================
// This Edge Function intercepts Supabase Auth OTP generation
// and sends the OTP to any Indian phone number via Fast2SMS.
// =============================================

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const getEnvVar = (name: string): string | null => Deno.env.get(name);

serve(async (req) => {
  // CORS Preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': '*',
      },
    });
  }

  try {
    const httpSmsKey = getEnvVar('HTTPSMS_API_KEY');
    const httpSmsFrom = getEnvVar('HTTPSMS_FROM_NUMBER');
    const fast2SmsKey = getEnvVar('FAST2SMS_API_KEY');

    if (!httpSmsKey && !fast2SmsKey) {
      console.error('Neither HTTPSMS_API_KEY nor FAST2SMS_API_KEY is configured in Supabase secrets');
      return new Response(
        JSON.stringify({ error: { http_code: 400, message: 'SMS provider not configured (HTTPSMS_API_KEY or FAST2SMS_API_KEY required)' } }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const payload = await req.json();
    console.log('Received Send SMS Hook payload:', JSON.stringify(payload));

    const rawPhone =
      payload?.user?.phone ||
      payload?.record?.phone ||
      payload?.phone ||
      '';

    const otp =
      payload?.sms?.otp ||
      payload?.record?.otp ||
      payload?.otp ||
      '';

    if (!rawPhone || !otp) {
      console.error('Missing phone or OTP in payload', { rawPhone, otp });
      return new Response(
        JSON.stringify({ error: { http_code: 400, message: 'Missing phone number or OTP' } }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Extract 10-digit Indian phone number
    const digitsOnly = String(rawPhone).replace(/\D/g, '');
    const cleanPhone = digitsOnly.length >= 10 ? digitsOnly.slice(-10) : digitsOnly;

    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      console.error('Invalid 10-digit Indian mobile number:', cleanPhone);
      return new Response(
        JSON.stringify({ error: { http_code: 400, message: `Invalid Indian mobile number: ${cleanPhone}` } }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const formattedPhone = `+91${cleanPhone}`;
    let sendSuccess = false;
    let lastError = '';

    // Route 1: httpSMS (uses your Android phone SIM card gateway)
    if (httpSmsKey && httpSmsFrom) {
      console.log(`Attempting OTP delivery via httpSMS to: ${formattedPhone} from ${httpSmsFrom}`);
      try {
        const httpSmsRes = await fetch('https://api.httpsms.com/v1/messages/send', {
          method: 'POST',
          headers: {
            'x-api-key': httpSmsKey,
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: JSON.stringify({
            content: `Your HASS safety verification code is ${otp}. Valid for 10 minutes.`,
            from: httpSmsFrom.startsWith('+') ? httpSmsFrom : `+${httpSmsFrom}`,
            to: formattedPhone,
          }),
        });

        const httpSmsData = await httpSmsRes.json();
        console.log('httpSMS API response:', JSON.stringify(httpSmsData));

        if (httpSmsRes.ok && (httpSmsData?.status === 'success' || httpSmsData?.data?.id)) {
          sendSuccess = true;
          console.log(`OTP successfully sent via httpSMS to ${formattedPhone}`);
        } else {
          lastError = httpSmsData?.message || `httpSMS HTTP ${httpSmsRes.status}`;
          console.warn('httpSMS delivery failed, will try fallback if available:', lastError);
        }
      } catch (err: any) {
        console.warn('httpSMS exception:', err.message);
        lastError = `httpSMS error: ${err.message}`;
      }
    }

    // Route 2: Fast2SMS Dedicated OTP Route
    if (!sendSuccess && fast2SmsKey) {
      console.log(`Sending OTP via Fast2SMS OTP route to: ${cleanPhone}`);
      try {
        const otpResponse = await fetch('https://www.fast2sms.com/dev/bulkV2', {
          method: 'POST',
          headers: {
            'authorization': fast2SmsKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            variables_values: String(otp),
            route: 'otp',
            numbers: cleanPhone,
          }),
        });

        const otpResult = await otpResponse.json();
        console.log('Fast2SMS OTP route response:', JSON.stringify(otpResult));

        if (otpResult.return === true) {
          sendSuccess = true;
        } else {
          lastError = Array.isArray(otpResult.message) ? otpResult.message.join(', ') : String(otpResult.message || 'OTP route failed');
        }
      } catch (err: any) {
        console.warn('Fast2SMS OTP route exception, trying fallback:', err.message);
        lastError = err.message;
      }
    }

    // Route 3: Fast2SMS Quick Route (q) Fallback
    if (!sendSuccess && fast2SmsKey) {
      console.log('Trying Fast2SMS Quick (q) route fallback...');
      try {
        const qResponse = await fetch('https://www.fast2sms.com/dev/bulkV2', {
          method: 'POST',
          headers: {
            'authorization': fast2SmsKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: `Your HASS safety verification code is ${otp}. Valid for 10 minutes.`,
            language: 'english',
            route: 'q',
            numbers: cleanPhone,
          }),
        });

        const qResult = await qResponse.json();
        console.log('Fast2SMS Quick route response:', JSON.stringify(qResult));

        if (qResult.return === true) {
          sendSuccess = true;
        } else {
          lastError = Array.isArray(qResult.message) ? qResult.message.join(', ') : String(qResult.message || 'Quick route failed');
        }
      } catch (err: any) {
        lastError = err.message;
      }
    }

    if (!sendSuccess) {
      console.error('All SMS dispatch attempts failed:', lastError);
      return new Response(
        JSON.stringify({ error: { http_code: 400, message: `SMS delivery failed: ${lastError}` } }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    console.log(`OTP successfully dispatched to ${formattedPhone}`);

    // Supabase Auth hook expects HTTP 200 with an empty JSON object {}
    return new Response(JSON.stringify({}), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    console.error('Unhandled error in send-sms-hook:', err);
    return new Response(
      JSON.stringify({ error: { http_code: 400, message: err.message || 'Internal server error' } }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }
});
