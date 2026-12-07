-- =============================================
-- Migration: Add Safety Profile & ICE Columns to Users Table
-- Run in Supabase SQL Editor
-- =============================================

ALTER TABLE users 
ADD COLUMN IF NOT EXISTS parent_phone TEXT,
ADD COLUMN IF NOT EXISTS address TEXT,
ADD COLUMN IF NOT EXISTS blood_group TEXT DEFAULT 'O+ POSITIVE',
ADD COLUMN IF NOT EXISTS photo_url TEXT;

COMMENT ON COLUMN users.parent_phone IS 'Primary guardian / parent contact phone number for direct SOS & WhatsApp dispatch';
COMMENT ON COLUMN users.address IS 'Residential / home address for emergency responders';
COMMENT ON COLUMN users.blood_group IS 'Emergency medical blood group (e.g. O+ POSITIVE)';
