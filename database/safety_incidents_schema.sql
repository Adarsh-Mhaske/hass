-- ========================================================
-- HASS - Safety Incidents & Disaster Alert Schema
-- Supports road accidents, floods, fires, blockages, collapses, etc.
-- Includes Supabase Realtime publication for live map streaming
-- ========================================================

CREATE TABLE IF NOT EXISTS public.safety_incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL CHECK (type IN ('accident', 'flood', 'fire', 'blockage', 'collapse', 'other')),
  title TEXT NOT NULL,
  description TEXT,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  address TEXT,
  severity TEXT NOT NULL DEFAULT 'medium' CHECK (severity IN ('critical', 'high', 'medium', 'low')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'investigating', 'resolved')),
  is_verified BOOLEAN NOT NULL DEFAULT false,
  is_demo BOOLEAN NOT NULL DEFAULT false,
  reported_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  source TEXT NOT NULL DEFAULT 'user_report' CHECK (source IN ('user_report', 'official', 'demo')),
  reported_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indices for fast geospatial and status queries
CREATE INDEX IF NOT EXISTS idx_safety_incidents_status ON public.safety_incidents (status);
CREATE INDEX IF NOT EXISTS idx_safety_incidents_type ON public.safety_incidents (type);
CREATE INDEX IF NOT EXISTS idx_safety_incidents_coords ON public.safety_incidents (latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_safety_incidents_reported_at ON public.safety_incidents (reported_at DESC);

-- Enable Row-Level Security
ALTER TABLE public.safety_incidents ENABLE ROW LEVEL SECURITY;

-- Allow all authenticated users (and anon) to view active incidents
CREATE POLICY "Anyone can view active incidents"
  ON public.safety_incidents
  FOR SELECT
  USING (true);

-- Allow authenticated users to report incidents
CREATE POLICY "Authenticated users can report incidents"
  ON public.safety_incidents
  FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- Allow incident reporters or admins to update their incidents
CREATE POLICY "Users can update their own reported incidents"
  ON public.safety_incidents
  FOR UPDATE
  USING (auth.uid() = reported_by);

-- Enable Supabase Realtime for live updates on this table
ALTER PUBLICATION supabase_realtime ADD TABLE public.safety_incidents;

-- Sample Seed Data for immediate demonstration (if needed)
INSERT INTO public.safety_incidents (type, title, description, latitude, longitude, address, severity, status, is_verified, is_demo, source)
VALUES
  ('accident', 'Major Vehicle Collision on Highway', 'Two cars collided near main crossing. Traffic is moving very slowly.', 20.9350, 77.7550, 'National Highway Bypass, Amravati', 'high', 'active', true, true, 'official'),
  ('flood', 'Waterlogging under Flyover', 'Heavy rainfall caused 2 feet water accumulation. Cars advised to avoid.', 20.9310, 77.7480, 'Railway Station Underpass', 'critical', 'active', true, true, 'official'),
  ('fire', 'Commercial Kitchen Fire Controlled', 'Fire brigade on scene. Smoke warning for nearby residents.', 20.9400, 77.7600, 'Market Square Complex', 'high', 'investigating', true, true, 'official'),
  ('blockage', 'Fallen Tree Blocking Two Lanes', 'Strong winds uprooted a banyan tree. Municipal workers en route.', 20.9280, 77.7420, 'College Road, Near City Garden', 'medium', 'active', false, true, 'user_report')
ON CONFLICT DO NOTHING;
