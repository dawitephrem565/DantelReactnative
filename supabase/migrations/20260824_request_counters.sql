-- Migration: Add counters and view tracking to product_requests
-- These columns power the web admin dashboard and feed stats.

-- View counters
ALTER TABLE product_requests ADD COLUMN IF NOT EXISTS view_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE product_requests ADD COLUMN IF NOT EXISTS pitch_list_view_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE product_requests ADD COLUMN IF NOT EXISTS accept_click_count INTEGER NOT NULL DEFAULT 0;

-- Business counters
ALTER TABLE product_requests ADD COLUMN IF NOT EXISTS total_orders INTEGER NOT NULL DEFAULT 0;
ALTER TABLE product_requests ADD COLUMN IF NOT EXISTS total_reviews INTEGER NOT NULL DEFAULT 0;
ALTER TABLE product_requests ADD COLUMN IF NOT EXISTS total_cancellations INTEGER NOT NULL DEFAULT 0;

-- Helper function: increment any integer column by 1
CREATE OR REPLACE FUNCTION increment_counter(table_name TEXT, row_id UUID, column_name TEXT)
RETURNS VOID AS $$
BEGIN
  EXECUTE format(
    'UPDATE %I SET %I = %I + 1 WHERE id = $1',
    table_name, column_name, column_name
  ) USING row_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Helper function: decrement any integer column by 1 (min 0)
CREATE OR REPLACE FUNCTION decrement_counter(table_name TEXT, row_id UUID, column_name TEXT)
RETURNS VOID AS $$
BEGIN
  EXECUTE format(
    'UPDATE %I SET %I = GREATEST(%I - 1, 0) WHERE id = $1',
    table_name, column_name, column_name
  ) USING row_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger: when a pitch is accepted, bump total_orders on the request
CREATE OR REPLACE FUNCTION bump_order_count_on_accept()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'accepted' AND OLD.status IS DISTINCT FROM 'accepted' THEN
    UPDATE product_requests SET total_orders = total_orders + 1 WHERE id = NEW.request_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_pitch_accepted ON pitches;
CREATE TRIGGER on_pitch_accepted
  AFTER UPDATE ON pitches
  FOR EACH ROW
  WHEN (NEW.status = 'accepted' AND OLD.status IS DISTINCT FROM 'accepted')
  EXECUTE FUNCTION bump_order_count_on_accept();

-- Trigger: when a review is inserted, bump total_reviews on the request
CREATE OR REPLACE FUNCTION bump_review_count_on_insert()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE product_requests SET total_reviews = total_reviews + 1
  WHERE id = (SELECT request_id FROM orders WHERE id = NEW.order_id);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_review_inserted ON pitch_reviews;
CREATE TRIGGER on_review_inserted
  AFTER INSERT ON pitch_reviews
  FOR EACH ROW
  EXECUTE FUNCTION bump_review_count_on_insert();

-- Trigger: when an order is cancelled/refunded, bump total_cancellations
CREATE OR REPLACE FUNCTION bump_cancellation_on_order()
RETURNS TRIGGER AS $$
BEGIN
  IF (NEW.status = 'cancelled' OR NEW.escrow_status = 'refunded')
     AND OLD.status IS DISTINCT FROM 'cancelled'
     AND OLD.escrow_status IS DISTINCT FROM 'refunded'
  THEN
    UPDATE product_requests SET total_cancellations = total_cancellations + 1
    WHERE id = NEW.request_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_order_cancelled ON orders;
CREATE TRIGGER on_order_cancelled
  AFTER UPDATE ON orders
  FOR EACH ROW
  WHEN ((NEW.status = 'cancelled' OR NEW.escrow_status = 'refunded')
        AND (OLD.status IS DISTINCT FROM 'cancelled' AND OLD.escrow_status IS DISTINCT FROM 'refunded'))
  EXECUTE FUNCTION bump_cancellation_on_order();

-- Grant execute on helper functions
GRANT EXECUTE ON FUNCTION increment_counter TO anon;
GRANT EXECUTE ON FUNCTION decrement_counter TO anon;

-- Backfill existing data
UPDATE product_requests pr SET
  total_orders = (SELECT count(*) FROM pitches WHERE request_id = pr.id AND status = 'accepted'),
  total_reviews = (
    SELECT count(*) FROM pitch_reviews
    WHERE order_id IN (SELECT id FROM orders WHERE request_id = pr.id)
  ),
  total_cancellations = (
    SELECT count(*) FROM orders
    WHERE request_id = pr.id AND (status = 'cancelled' OR escrow_status = 'refunded')
  );
