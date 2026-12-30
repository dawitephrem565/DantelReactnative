-- =====================================================
-- Challenge a Friend — Supabase Migration
-- Run this against your Supabase project SQL editor
-- =====================================================

-- 1. user_profiles table (for search)
-- Stores public user info derived from Firebase Auth.
-- The app's supabaseClient uses anon key; RLS lets users read all profiles
-- but only the owner can update their own row.
CREATE TABLE IF NOT EXISTS user_profiles (
  id          TEXT PRIMARY KEY,            -- Firebase Auth UID
  username    TEXT UNIQUE,
  full_name   TEXT,
  avatar_url  TEXT,
  created_at  TIMESTAMPTZ DEFAULT now()
);

-- Auto-create profile row when a new user signs up via Firebase Auth.
-- Requires a service-role webhook or Edge Function; alternatively seed manually.
-- This trigger covers Supabase Auth users. For Firebase-only auth, call
-- the insert from your backend on first login.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.user_profiles (id, username, full_name)
  VALUES (NEW.id, NEW.raw_user_meta_data->>'username', NEW.raw_user_meta_data->>'full_name')
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Uncomment if using Supabase Auth (not Firebase):
-- CREATE TRIGGER on_auth_user_created
--   AFTER INSERT ON auth.users
--   FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;

-- Anyone authenticated can read profiles (needed for search)
CREATE POLICY "Profiles are readable by authenticated users"
  ON user_profiles FOR SELECT
  TO authenticated
  USING (true);

-- Users can only update their own profile
CREATE POLICY "Users can update own profile"
  ON user_profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id);

-- =====================================================
-- 2. challenge_friend — core challenge table
-- =====================================================
CREATE TABLE IF NOT EXISTS challenge_friend (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  host_id         TEXT NOT NULL,                          -- Firebase Auth UID of creator
  opponent_id     TEXT,                                   -- Firebase Auth UID of acceptor (null until accepted)
  opponent_contact TEXT,                                  -- fallback contact if no username
  challenge_name  TEXT,                                   -- optional friendly name
  target_amount   NUMERIC NOT NULL CHECK (target_amount > 0),
  start_date      TIMESTAMPTZ NOT NULL DEFAULT now(),
  end_date        TIMESTAMPTZ NOT NULL,
  privacy_mode    TEXT NOT NULL DEFAULT 'directional' CHECK (privacy_mode IN ('exact','directional')),
  status          TEXT NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending','negotiating','active','completed','expired','declined')),
  created_at      TIMESTAMPTZ DEFAULT now(),
  updated_at      TIMESTAMPTZ DEFAULT now()
);

-- Indexes for fast lookups
CREATE INDEX IF NOT EXISTS idx_challenge_friend_host   ON challenge_friend (host_id);
CREATE INDEX IF NOT EXISTS idx_challenge_friend_opp    ON challenge_friend (opponent_id);
CREATE INDEX IF NOT EXISTS idx_challenge_friend_status ON challenge_friend (status);

ALTER TABLE challenge_friend ENABLE ROW LEVEL SECURITY;

-- Host can insert new challenges
CREATE POLICY "Host can create challenge"
  ON challenge_friend FOR INSERT
  TO authenticated
  WITH CHECK (host_id = auth.uid() OR host_id = current_setting('request.jwt.claims', true)::json->>'sub');

-- Both host and opponent can read
CREATE POLICY "Participants can read challenge"
  ON challenge_friend FOR SELECT
  TO authenticated
  USING (
    host_id = auth.uid()
    OR opponent_id = auth.uid()
    -- fallback: check JWT sub claim
    OR host_id = current_setting('request.jwt.claims', true)::json->>'sub'
    OR opponent_id = current_setting('request.jwt.claims', true)::json->>'sub'
  );

-- Both host and opponent can update (accept, negotiate, complete)
CREATE POLICY "Participants can update challenge"
  ON challenge_friend FOR UPDATE
  TO authenticated
  USING (
    host_id = auth.uid()
    OR opponent_id = auth.uid()
    OR host_id = current_setting('request.jwt.claims', true)::json->>'sub'
    OR opponent_id = current_setting('request.jwt.claims', true)::json->>'sub'
  );

-- =====================================================
-- 3. challenge_friend_negotiation — negotiation rounds
-- =====================================================
CREATE TABLE IF NOT EXISTS challenge_friend_negotiation (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id      UUID NOT NULL REFERENCES challenge_friend(id) ON DELETE CASCADE,
  proposed_by       TEXT NOT NULL,                        -- Firebase UID of proposer
  proposed_target   NUMERIC NOT NULL CHECK (proposed_target > 0),
  proposed_end_date TIMESTAMPTZ NOT NULL,
  round_number      INT NOT NULL CHECK (round_number BETWEEN 1 AND 2),
  created_at        TIMESTAMPTZ DEFAULT now(),
  UNIQUE(challenge_id, round_number)
);

CREATE INDEX IF NOT EXISTS idx_negotiation_challenge ON challenge_friend_negotiation (challenge_id);

ALTER TABLE challenge_friend_negotiation ENABLE ROW LEVEL SECURITY;

-- Participants can read negotiation rounds
CREATE POLICY "Participants can read negotiations"
  ON challenge_friend_negotiation FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM challenge_friend c
      WHERE c.id = challenge_id
        AND (c.host_id = auth.uid() OR c.opponent_id = auth.uid()
             OR c.host_id = current_setting('request.jwt.claims', true)::json->>'sub'
             OR c.opponent_id = current_setting('request.jwt.claims', true)::json->>'sub')
    )
  );

-- Participants can insert negotiation rounds (max 2 enforced by app, not DB)
CREATE POLICY "Participants can propose"
  ON challenge_friend_negotiation FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM challenge_friend c
      WHERE c.id = challenge_id
        AND (c.host_id = auth.uid() OR c.opponent_id = auth.uid()
             OR c.host_id = current_setting('request.jwt.claims', true)::json->>'sub'
             OR c.opponent_id = current_setting('request.jwt.claims', true)::json->>'sub')
    )
  );

-- =====================================================
-- 4. Auto-expire unaccepted invites (Edge Function / pg_cron)
-- =====================================================
-- Option A: Supabase Edge Function (recommended)
-- Create an Edge Function called `expire-challenge-invites` that:
--   1. Queries: SELECT id FROM challenge_friend WHERE status='pending' AND created_at < now() - INTERVAL '5 days'
--   2. Updates those rows to status='expired'
--   3. Schedules via pg_cron or external cron (e.g. GitHub Actions, Vercel Cron)

-- Option B: Direct SQL (if pg_cron extension is enabled)
-- SELECT cron.schedule(
--   'expire-challenge-invites',
--   '0 2 * * *',  -- daily at 2 AM UTC
--   $$ UPDATE challenge_friend SET status='expired', updated_at=now()
--      WHERE status='pending' AND created_at < now() - INTERVAL '5 days'; $$
-- );

-- =====================================================
-- 5. Auto-complete active challenges past end_date
-- =====================================================
-- Option A: Edge Function
-- SELECT cron.schedule(
--   'complete-challenges',
--   '0 3 * * *',  -- daily at 3 AM UTC
--   $$ UPDATE challenge_friend SET status='completed', updated_at=now()
--      WHERE status='active' AND end_date < now(); $$
-- );

-- =====================================================
-- 6. Nudge notifications (via Edge Function calling Telegram bot API)
-- =====================================================
-- See challenge-friend/backend/nudge-cron.ts for the Edge Function / serverless
-- implementation that sends Telegram messages based on:
--   - daily if ≤7 days remaining
--   - every 2–3 days if >7 days
--   - daily in final 3 days
