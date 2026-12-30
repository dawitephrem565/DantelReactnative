-- Dual-Sided Chapa Delivery Payment Migration
-- Run this in Supabase SQL Editor

-- 1. Add new columns to orders table
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS buyer_delivery_paid boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS seller_delivery_paid boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS buyer_chapa_tx_ref text,
  ADD COLUMN IF NOT EXISTS seller_chapa_tx_ref text,
  ADD COLUMN IF NOT EXISTS dual_payment_status text DEFAULT 'pending_payments'
    CHECK (dual_payment_status IN ('pending_payments', 'buyer_paid_only', 'seller_paid_only', 'both_paid_ready'));

-- 2. Function to check dual payment status
CREATE OR REPLACE FUNCTION update_dual_payment_status()
RETURNS trigger AS $$
BEGIN
  IF NEW.buyer_delivery_paid = true AND NEW.seller_delivery_paid = true THEN
    NEW.dual_payment_status := 'both_paid_ready';
    NEW.status := 'confirmed';
    NEW.escrow_status := 'dispatched';
  ELSIF NEW.buyer_delivery_paid = true AND (NEW.seller_delivery_paid = false OR NEW.seller_delivery_paid IS NULL) THEN
    NEW.dual_payment_status := 'buyer_paid_only';
  ELSIF NEW.seller_delivery_paid = true AND (NEW.buyer_delivery_paid = false OR NEW.buyer_delivery_paid IS NULL) THEN
    NEW.dual_payment_status := 'seller_paid_only';
  ELSE
    NEW.dual_payment_status := 'pending_payments';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. Trigger on orders table
DROP TRIGGER IF EXISTS trg_check_dual_delivery_payments ON orders;
CREATE TRIGGER trg_check_dual_delivery_payments
  BEFORE UPDATE OF buyer_delivery_paid, seller_delivery_paid ON orders
  FOR EACH ROW
  EXECUTE FUNCTION update_dual_payment_status();

-- 4. Grant execute permission
GRANT EXECUTE ON FUNCTION update_dual_payment_status() TO authenticated;
GRANT EXECUTE ON FUNCTION update_dual_payment_status() TO service_role;
