-- =====================================================
-- Find This For Me — Supabase Migration
-- Run this against your Supabase project SQL editor
-- =====================================================
-- The app authenticates with Firebase, so Supabase user ids are the
-- Firebase Auth UIDs. Policies allow reads by any authenticated user
-- (feed is public to signed-in users) and writes only when the acting
-- user's UID matches the row owner, falling back to the JWT 'sub' claim.

-- =====================================================
-- 1. product_requests — buyer requests on the public feed
-- =====================================================
CREATE TABLE IF NOT EXISTS product_requests (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id         TEXT NOT NULL,                       -- Firebase Auth UID of the requester
  product_name    TEXT NOT NULL,
  product_image    TEXT,                                -- legacy single image (kept for back-compat)
  photos           TEXT[] NOT NULL DEFAULT '{}',        -- up to 5 reference photos (carousel)
  description      TEXT,
  category         TEXT,
  max_budget_etb   NUMERIC,                             -- optional; NULL means "best offer"
                      CHECK (max_budget_etb IS NULL OR max_budget_etb > 0),
  location         TEXT NOT NULL,                       -- delivery city/area
  status           TEXT NOT NULL DEFAULT 'active'
                     CHECK (status IN ('active','accepted','expired','declined')),
  accepted_pitch_id UUID,                               -- set when the buyer accepts a pitch
  pitches_count    INTEGER NOT NULL DEFAULT 0,
  expires_at       TIMESTAMPTZ,                         -- derived from the selected weeks
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),  -- inserted date (timestamptz)
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()   -- updated date (timestamptz)
);

-- Add the photos column for deployments that already created the table
ALTER TABLE product_requests ADD COLUMN IF NOT EXISTS photos TEXT[] NOT NULL DEFAULT '{}';

-- Guarantee created_at / updated_at columns exist with defaults on every table
-- (deployments that created these tables earlier may be missing them).
ALTER TABLE product_requests ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE product_requests ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE pitches         ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE pitches         ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- Deployments that previously used product_title get renamed to product_name
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'product_requests' AND column_name = 'product_title') THEN
    ALTER TABLE product_requests RENAME COLUMN product_title TO product_name;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_product_requests_buyer  ON product_requests (buyer_id);
CREATE INDEX IF NOT EXISTS idx_product_requests_status ON product_requests (status);
CREATE INDEX IF NOT EXISTS idx_product_requests_created ON product_requests (created_at DESC);

ALTER TABLE product_requests ENABLE ROW LEVEL SECURITY;

-- Feed is public to signed-in users
CREATE POLICY "Requests are readable by authenticated users"
  ON product_requests FOR SELECT
  TO authenticated
  USING (true);

-- Buyer can create a request
CREATE POLICY "Buyer can create request"
  ON product_requests FOR INSERT
  TO authenticated
  WITH CHECK (
    buyer_id = auth.uid()
    OR buyer_id = current_setting('request.jwt.claims', true)::json->>'sub'
  );

-- Buyer can update their own request (repost, accept a pitch)
CREATE POLICY "Buyer can update own request"
  ON product_requests FOR UPDATE
  TO authenticated
  USING (
    buyer_id = auth.uid()
    OR buyer_id = current_setting('request.jwt.claims', true)::json->>'sub'
  );

-- =====================================================
-- 2. pitches — supplier offers against a request
-- =====================================================
CREATE TABLE IF NOT EXISTS pitches (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id        UUID NOT NULL REFERENCES product_requests(id) ON DELETE CASCADE,
  supplier_id       TEXT NOT NULL,                      -- Firebase Auth UID of the supplier
  offered_price_etb NUMERIC NOT NULL CHECK (offered_price_etb > 0),
  photos            TEXT[] NOT NULL DEFAULT '{}',       -- URLs (or URIs) of item photos
  stock_location    TEXT NOT NULL,
  note_to_buyer     TEXT,
  status            TEXT NOT NULL DEFAULT 'submitted'
                      CHECK (status IN ('submitted','accepted','declined','sold_out')),
  is_available      BOOLEAN NOT NULL DEFAULT true,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pitches_request   ON pitches (request_id);
CREATE INDEX IF NOT EXISTS idx_pitches_supplier  ON pitches (supplier_id);
CREATE INDEX IF NOT EXISTS idx_pitches_status    ON pitches (status);

-- Repair columns on existing tables that were created before they existed
ALTER TABLE pitches ADD COLUMN IF NOT EXISTS photos TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE pitches ADD COLUMN IF NOT EXISTS is_available BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE pitches ENABLE ROW LEVEL SECURITY;

-- Pitches are readable by any authenticated user (buyer reviews them)
CREATE POLICY "Pitches are readable by authenticated users"
  ON pitches FOR SELECT
  TO authenticated
  USING (true);

-- Supplier can submit a pitch
CREATE POLICY "Supplier can create pitch"
  ON pitches FOR INSERT
  TO authenticated
  WITH CHECK (
    supplier_id = auth.uid()
    OR supplier_id = current_setting('request.jwt.claims', true)::json->>'sub'
  );

-- Supplier can update their own pitch; buyer can accept/decline a pitch
CREATE POLICY "Supplier or buyer can update pitch"
  ON pitches FOR UPDATE
  TO authenticated
  USING (
    supplier_id = auth.uid()
    OR supplier_id = current_setting('request.jwt.claims', true)::json->>'sub'
    OR EXISTS (
      SELECT 1 FROM product_requests r
      WHERE r.id = request_id
        AND (r.buyer_id = auth.uid()
             OR r.buyer_id = current_setting('request.jwt.claims', true)::json->>'sub')
    )
  );

-- =====================================================
-- 3. saved_pitches — bookmark a pitch (optional favorites)
-- =====================================================
CREATE TABLE IF NOT EXISTS saved_pitches (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    TEXT NOT NULL,                             -- Firebase Auth UID
  pitch_id   UUID NOT NULL REFERENCES pitches(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, pitch_id)
);

CREATE INDEX IF NOT EXISTS idx_saved_pitches_user ON saved_pitches (user_id);

-- Repair columns on existing saved_pitches tables
ALTER TABLE saved_pitches ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE saved_pitches ENABLE ROW LEVEL SECURITY;

-- Users can only see their own saved pitches
CREATE POLICY "Users can read own saved pitches"
  ON saved_pitches FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR user_id = current_setting('request.jwt.claims', true)::json->>'sub'
  );

CREATE POLICY "Users can save a pitch"
  ON saved_pitches FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    OR user_id = current_setting('request.jwt.claims', true)::json->>'sub'
  );

CREATE POLICY "Users can unsave a pitch"
  ON saved_pitches FOR DELETE
  TO authenticated
  USING (
    user_id = auth.uid()
    OR user_id = current_setting('request.jwt.claims', true)::json->>'sub'
  );

-- =====================================================
-- 4. orders — escrow order created when a pitch is accepted
--    (table already exists for the challenge flow; add columns)
-- =====================================================
ALTER TABLE orders ADD COLUMN IF NOT EXISTS pitch_id UUID;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS request_id UUID;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS purchaser_id TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS supplier_id TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS total_amount NUMERIC;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS down_payment_etb NUMERIC;    -- 25% of total paid at acceptance
ALTER TABLE orders ADD COLUMN IF NOT EXISTS escrow_status TEXT DEFAULT 'held_in_escrow'
  CHECK (escrow_status IN ('held_in_escrow','dispatched','delivered','released','refunded'));
-- Shipping details collected on the payment/checkout screen
ALTER TABLE orders ADD COLUMN IF NOT EXISTS recipient_name TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS recipient_address TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS recipient_city TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS recipient_subcity TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS recipient_phone TEXT;

-- Guarantee a timestamptz created_at on orders (used by the order status screen)
ALTER TABLE orders ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE orders ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- =====================================================
-- 5. Photo storage bucket + policies
-- =====================================================
-- The app authenticates with Firebase and calls Supabase with the anon key,
-- so upload/read policies must allow the anon (public) role, not just
-- "authenticated" (which requires a Supabase JWT session the app never has).
-- Find-This-For-Me uploads reuse the existing public "product-images" bucket
-- (already used by the Sell/Store flow) under a "find-this-for-me/" folder.
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true)
ON CONFLICT (id) DO NOTHING;

-- Allow anyone to upload objects into this public bucket
DROP POLICY IF EXISTS "Public can upload to product-images"
  ON storage.objects;
CREATE POLICY "Public can upload to product-images"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'product-images');

-- Objects are public (readable by everyone via the public URL)
DROP POLICY IF EXISTS "product-images are publicly readable"
  ON storage.objects;
CREATE POLICY "product-images are publicly readable"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'product-images');
