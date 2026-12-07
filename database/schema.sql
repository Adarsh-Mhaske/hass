-- =============================================
-- HASS Database Schema
-- =============================================
-- Run this in Supabase SQL Editor

-- =============================================
-- Enable UUID extension
-- =============================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================
-- Timestamp Auto-Update Trigger Function
-- =============================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =============================================
-- Users Table
-- =============================================
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  phone TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  email TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- Contacts Table (Trusted Circle)
-- =============================================
CREATE TABLE IF NOT EXISTS contacts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  type TEXT CHECK (type IN ('primary', 'secondary')) NOT NULL,
  is_verified BOOLEAN DEFAULT FALSE,
  has_hass_app BOOLEAN DEFAULT FALSE,
  hass_device_token TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index
CREATE INDEX IF NOT EXISTS idx_contacts_user_id ON contacts(user_id);
CREATE INDEX IF NOT EXISTS idx_contacts_phone ON contacts(phone);
CREATE UNIQUE INDEX IF NOT EXISTS idx_contacts_user_phone ON contacts(user_id, phone);

-- =============================================
-- Device Tokens Table (FCM)
-- =============================================
CREATE TABLE IF NOT EXISTS device_tokens (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  fcm_token TEXT NOT NULL,
  device_type TEXT DEFAULT 'android',
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, fcm_token)
);

-- Indexes for fast token lookups
CREATE INDEX IF NOT EXISTS idx_device_tokens_fcm_token ON device_tokens(fcm_token);
CREATE INDEX IF NOT EXISTS idx_device_tokens_user_id ON device_tokens(user_id);

-- =============================================
-- SOS Events Table
-- =============================================
CREATE TABLE IF NOT EXISTS sos_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  status TEXT CHECK (status IN ('active', 'resolved', 'cancelled')) DEFAULT 'active',
  triggered_at TIMESTAMPTZ DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  accuracy DOUBLE PRECISION,
  battery_level INTEGER,
  is_offline BOOLEAN DEFAULT FALSE,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_sos_events_user_id ON sos_events(user_id);
CREATE INDEX IF NOT EXISTS idx_sos_events_status ON sos_events(status);
CREATE INDEX IF NOT EXISTS idx_sos_events_triggered_at ON sos_events(triggered_at DESC);

-- =============================================
-- Location Updates Table
-- =============================================
CREATE TABLE IF NOT EXISTS location_updates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sos_id UUID REFERENCES sos_events(id) ON DELETE CASCADE NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  accuracy DOUBLE PRECISION,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  is_offline BOOLEAN DEFAULT FALSE,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index
CREATE INDEX IF NOT EXISTS idx_location_updates_sos_id ON location_updates(sos_id);
CREATE INDEX IF NOT EXISTS idx_location_updates_timestamp ON location_updates(timestamp DESC);

-- =============================================
-- Check-ins Table
-- =============================================
CREATE TABLE IF NOT EXISTS check_ins (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  scheduled_at TIMESTAMPTZ NOT NULL,
  confirmed_at TIMESTAMPTZ,
  status TEXT CHECK (status IN ('pending', 'confirmed', 'missed', 'escalated')) DEFAULT 'pending',
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index
CREATE INDEX IF NOT EXISTS idx_check_ins_user_id ON check_ins(user_id);
CREATE INDEX IF NOT EXISTS idx_check_ins_status ON check_ins(status);

-- =============================================
-- Notification Records Table
-- =============================================
CREATE TABLE IF NOT EXISTS notification_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sos_id UUID REFERENCES sos_events(id) ON DELETE CASCADE NOT NULL,
  contact_id UUID REFERENCES contacts(id) ON DELETE CASCADE NOT NULL,
  type TEXT CHECK (type IN ('fcm', 'sms', 'whatsapp')) NOT NULL,
  status TEXT CHECK (status IN ('pending', 'requested', 'sent', 'delivered', 'failed')) DEFAULT 'pending',
  sent_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- User Settings Table
-- =============================================
CREATE TABLE IF NOT EXISTS user_settings (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  check_in_enabled BOOLEAN DEFAULT FALSE,
  location_enabled BOOLEAN DEFAULT TRUE,
  notifications_enabled BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_settings_user_id ON user_settings(user_id);

ALTER TABLE user_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage own settings" ON user_settings;
CREATE POLICY "Users can manage own settings"
  ON user_settings FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP TRIGGER IF EXISTS update_user_settings_updated_at ON user_settings;
CREATE TRIGGER update_user_settings_updated_at
  BEFORE UPDATE ON user_settings
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Index
CREATE INDEX IF NOT EXISTS idx_notification_records_sos_id ON notification_records(sos_id);
CREATE INDEX IF NOT EXISTS idx_notification_records_status ON notification_records(status);

-- Composite indexes for hot query paths
CREATE INDEX IF NOT EXISTS idx_contacts_user_verified ON contacts(user_id, is_verified) WHERE is_verified = TRUE;
CREATE INDEX IF NOT EXISTS idx_sos_events_active ON sos_events(user_id, status, triggered_at DESC)
  WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_location_updates_sos_time ON location_updates(sos_id, timestamp DESC);

-- =============================================
-- Safety History Table
-- =============================================
CREATE TABLE IF NOT EXISTS safety_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  event_type TEXT CHECK (event_type IN ('sos', 'check_in', 'sos_resolved', 'sos_cancelled', 'alert_sent')) NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index
CREATE INDEX IF NOT EXISTS idx_safety_history_user_id ON safety_history(user_id);
CREATE INDEX IF NOT EXISTS idx_safety_history_created_at ON safety_history(created_at DESC);

-- =============================================
-- Row Level Security (RLS)
-- =============================================

-- Enable RLS
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE device_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE sos_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE location_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE check_ins ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE safety_history ENABLE ROW LEVEL SECURITY;

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view own profile" ON users;
DROP POLICY IF EXISTS "Users can update own profile" ON users;
DROP POLICY IF EXISTS "Users can manage own contacts" ON contacts;
DROP POLICY IF EXISTS "Users can manage own device tokens" ON device_tokens;
DROP POLICY IF EXISTS "Users can manage own sos events" ON sos_events;
DROP POLICY IF EXISTS "Users can view own location updates" ON location_updates;
DROP POLICY IF EXISTS "Users can manage own check_ins" ON check_ins;
DROP POLICY IF EXISTS "Users can view own notifications" ON notification_records;
DROP POLICY IF EXISTS "Users can view own history" ON safety_history;

-- Users table policies
CREATE POLICY "Users can view own profile"
  ON users FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON users FOR UPDATE
  USING (auth.uid() = id);

-- Contacts table policies
CREATE POLICY "Users can manage own contacts"
  ON contacts FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Device tokens policies
CREATE POLICY "Users can manage own device tokens"
  ON device_tokens FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- SOS events policies
CREATE POLICY "Users can manage own sos events"
  ON sos_events FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Location updates policies (read-only for user)
CREATE POLICY "Users can view own location updates"
  ON location_updates FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM sos_events
      WHERE sos_events.id = location_updates.sos_id
      AND sos_events.user_id = auth.uid()
    )
  );

CREATE POLICY "System can insert location updates"
  ON location_updates FOR INSERT
  WITH CHECK (true);

-- Check-ins policies
CREATE POLICY "Users can manage own check_ins"
  ON check_ins FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Notification records policies
CREATE POLICY "Users can view own notifications"
  ON notification_records FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM sos_events
      WHERE sos_events.id = notification_records.sos_id
      AND sos_events.user_id = auth.uid()
    )
  );

-- Safety history policies
CREATE POLICY "Users can view own history"
  ON safety_history FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "System can insert history"
  ON safety_history FOR INSERT
  WITH CHECK (true);

-- =============================================
-- Functions and Triggers
-- =============================================

-- Function: Update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers
DROP TRIGGER IF EXISTS update_users_updated_at ON users;
CREATE TRIGGER update_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_contacts_updated_at ON contacts;
CREATE TRIGGER update_contacts_updated_at
  BEFORE UPDATE ON contacts
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_device_tokens_updated_at ON device_tokens;
CREATE TRIGGER update_device_tokens_updated_at
  BEFORE UPDATE ON device_tokens
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_sos_events_updated_at ON sos_events;
CREATE TRIGGER update_sos_events_updated_at
  BEFORE UPDATE ON sos_events
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_location_updates_updated_at ON location_updates;
CREATE TRIGGER update_location_updates_updated_at
  BEFORE UPDATE ON location_updates
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_check_ins_updated_at ON check_ins;
CREATE TRIGGER update_check_ins_updated_at
  BEFORE UPDATE ON check_ins
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_safety_history_updated_at ON safety_history;
CREATE TRIGGER update_safety_history_updated_at
  BEFORE UPDATE ON safety_history
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Function: Auto-create user profile on signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  user_phone TEXT;
  user_name TEXT;
BEGIN
  -- Extract phone from various possible sources
  user_phone := COALESCE(
    NEW.phone,
    NEW.raw_user_meta_data->>'phone',
    NEW.raw_user_meta_data->>'phone_number'
  );

  -- Allow users with no phone (email-only signup). Insert whatever we have;
  -- empty string triggers a CHECK to skip the row via ON CONFLICT.
  IF user_phone IS NULL OR user_phone = '' THEN
    user_phone := NULL;
  END IF;

  -- Extract name from metadata
  user_name := COALESCE(
    NEW.raw_user_meta_data->>'name',
    NEW.raw_user_meta_data->>'full_name',
    'User'
  );

  -- Insert user record: always insert (phone may be null for email-only signups).
  -- For phone users, store the number. For email-only, store null phone — downstream
  -- code must handle null phone (use sender's name as fallback for SMS, not phone).
  INSERT INTO public.users (id, phone, name)
  VALUES (NEW.id, user_phone, user_name)
  ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    updated_at = NOW();

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger: Auto-create profile
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();

-- =============================================
-- Realtime Subscriptions
-- =============================================

-- Enable realtime for critical tables (idempotent)
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE sos_events;
EXCEPTION WHEN duplicate_object THEN
  NULL; -- Already added, ignore
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE location_updates;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE notification_records;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END $$;

-- =============================================
-- Utility Functions
-- =============================================

-- Function: Clean up old location updates (older than 30 days)
CREATE OR REPLACE FUNCTION cleanup_old_location_updates()
RETURNS void AS $$
BEGIN
  DELETE FROM location_updates
  WHERE timestamp < NOW() - INTERVAL '30 days'
  AND sos_id IN (
    SELECT id FROM sos_events
    WHERE status IN ('resolved', 'cancelled')
    AND resolved_at < NOW() - INTERVAL '7 days'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function: Get active SOS for user
CREATE OR REPLACE FUNCTION get_active_sos(p_user_id UUID)
RETURNS TABLE (
  id UUID,
  triggered_at TIMESTAMPTZ,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  accuracy DOUBLE PRECISION
) AS $$
BEGIN
  RETURN QUERY
  SELECT s.id, s.triggered_at, s.latitude, s.longitude, s.accuracy
  FROM sos_events s
  WHERE s.user_id = p_user_id
  AND s.status = 'active'
  ORDER BY s.triggered_at DESC
  LIMIT 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- Comments
-- =============================================
COMMENT ON TABLE users IS 'HASS user profiles linked to auth.users';
COMMENT ON TABLE contacts IS 'Trusted circle - primary and secondary emergency contacts';
COMMENT ON TABLE sos_events IS 'Emergency SOS events with location and status';
COMMENT ON TABLE location_updates IS 'Real-time location updates during active SOS';
COMMENT ON TABLE check_ins IS 'Safety check-in scheduled and confirmed events';
COMMENT ON TABLE notification_records IS 'Tracking all notifications sent (FCM, SMS, WhatsApp)';
COMMENT ON TABLE safety_history IS 'Complete safety event history for users';
