-- =============================================================================
-- Migration: 20261229000002_add_manual_discount_and_tip.sql
-- Commit 12: Add Manual Discount (Rp / %) and Kapster Tip (separate from omset)
-- Gaps: G-04, G-07
-- Safe & idempotent: uses ADD COLUMN IF NOT EXISTS and preserves existing data.
-- =============================================================================

BEGIN;

-- 1. Add manual discount & tip columns to public.transactions
ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS manual_discount_type VARCHAR(20) NULL,
  ADD COLUMN IF NOT EXISTS manual_discount_value NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS discount_note TEXT NULL,
  ADD COLUMN IF NOT EXISTS tip_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_manual_discount_type'
  ) THEN
    ALTER TABLE public.transactions
      ADD CONSTRAINT chk_manual_discount_type
      CHECK (manual_discount_type IS NULL OR manual_discount_type IN ('fixed', 'percentage'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_manual_discount_value_non_negative'
  ) THEN
    ALTER TABLE public.transactions
      ADD CONSTRAINT chk_manual_discount_value_non_negative
      CHECK (manual_discount_value >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_tip_amount_non_negative'
  ) THEN
    ALTER TABLE public.transactions
      ADD CONSTRAINT chk_tip_amount_non_negative
      CHECK (tip_amount >= 0);
  END IF;
END $$;

-- 2. Update server-side total calculation trigger to honor manual discounts
--    while keeping tip_amount STRICTLY SEPARATE from total_amount (omset).
CREATE OR REPLACE FUNCTION public.fn_recalculate_and_validate_transaction_total()
RETURNS TRIGGER AS $$
DECLARE
    v_items_subtotal NUMERIC(12,2);
    v_discount_val NUMERIC(12,2) := 0.00;
    v_discount_type VARCHAR(20) := 'percentage';
    v_discount_amount NUMERIC(12,2) := 0.00;
    v_has_items BOOLEAN;
BEGIN
    NEW.tip_amount := GREATEST(0, ROUND(COALESCE(NEW.tip_amount, 0)));
    NEW.manual_discount_value := GREATEST(0, COALESCE(NEW.manual_discount_value, 0));

    IF NEW.status = 'Done' THEN
        SELECT EXISTS (
            SELECT 1 FROM public.transaction_items WHERE transaction_id = NEW.id
        ) INTO v_has_items;

        IF v_has_items THEN
            SELECT COALESCE(SUM(s.harga_jual * COALESCE(ti.quantity, 1)), 0.00)
            INTO v_items_subtotal
            FROM public.transaction_items ti
            JOIN public.services s ON ti.service_id = s.id
            WHERE ti.transaction_id = NEW.id;

            -- Priority 1: Manual discount (entered directly by cashier in POS)
            IF NEW.manual_discount_value > 0 AND NEW.manual_discount_type IS NOT NULL THEN
                IF NEW.manual_discount_type = 'percentage' THEN
                    v_discount_amount := ROUND(v_items_subtotal * LEAST(100, NEW.manual_discount_value) / 100);
                ELSE
                    v_discount_amount := ROUND(NEW.manual_discount_value);
                END IF;
            -- Priority 2: Catalog / customer promo discount (discount_id)
            ELSIF NEW.discount_id IS NOT NULL THEN
                SELECT nilai, tipe INTO v_discount_val, v_discount_type
                FROM public.discounts
                WHERE id = NEW.discount_id AND is_active = TRUE;

                IF FOUND THEN
                    IF v_discount_type = 'percentage' THEN
                        v_discount_amount := ROUND(v_items_subtotal * v_discount_val / 100);
                    ELSE
                        v_discount_amount := ROUND(v_discount_val);
                    END IF;
                END IF;
            END IF;

            v_discount_amount := LEAST(v_items_subtotal, GREATEST(0, v_discount_amount));
            NEW.discount_amount := v_discount_amount;
            -- Omset (total_amount) excludes tip_amount
            NEW.total_amount := GREATEST(0, ROUND(v_items_subtotal - v_discount_amount));
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. Update upsert_transaction() RPC for offline replay compatibility
CREATE OR REPLACE FUNCTION public.upsert_transaction(p_transaction_payload JSONB)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_id UUID;
  v_customer_id UUID;
  v_updated_at TIMESTAMPTZ;
BEGIN
  v_id := (p_transaction_payload->>'id')::UUID;
  v_updated_at := COALESCE((p_transaction_payload->>'updated_at')::TIMESTAMPTZ, NOW());
  v_customer_id := NULLIF(p_transaction_payload->>'customer_id', '')::UUID;

  INSERT INTO transactions (
    id, customer_id, session_id, customer_name, customer_phone,
    processed_by, appointment_id, discount_id,
    discount_amount, manual_discount_type, manual_discount_value, discount_note,
    tip_amount, payment_method, offline_sender, offline_media,
    status, total_amount, created_at, updated_at
  ) VALUES (
    v_id,
    v_customer_id,
    COALESCE((p_transaction_payload->>'session_id')::UUID, gen_random_uuid()),
    NULLIF(p_transaction_payload->>'customer_name', ''),
    NULLIF(p_transaction_payload->>'customer_phone', ''),
    (p_transaction_payload->>'processed_by')::UUID,
    NULLIF(p_transaction_payload->>'appointment_id', '')::UUID,
    NULLIF(p_transaction_payload->>'discount_id', '')::UUID,
    COALESCE((p_transaction_payload->>'discount_amount')::NUMERIC, 0),
    NULLIF(p_transaction_payload->>'manual_discount_type', ''),
    COALESCE((p_transaction_payload->>'manual_discount_value')::NUMERIC, 0),
    NULLIF(p_transaction_payload->>'discount_note', ''),
    COALESCE((p_transaction_payload->>'tip_amount')::NUMERIC, 0),
    (p_transaction_payload->>'payment_method'),
    NULLIF(p_transaction_payload->>'offline_sender', ''),
    NULLIF(p_transaction_payload->>'offline_media', ''),
    COALESCE(p_transaction_payload->>'status', 'Done'),
    (p_transaction_payload->>'total_amount')::NUMERIC,
    (p_transaction_payload->>'created_at')::TIMESTAMPTZ,
    v_updated_at
  )
  ON CONFLICT (id) DO UPDATE SET
    customer_id           = EXCLUDED.customer_id,
    session_id            = EXCLUDED.session_id,
    customer_name         = EXCLUDED.customer_name,
    customer_phone        = EXCLUDED.customer_phone,
    discount_amount       = EXCLUDED.discount_amount,
    manual_discount_type  = EXCLUDED.manual_discount_type,
    manual_discount_value = EXCLUDED.manual_discount_value,
    discount_note         = EXCLUDED.discount_note,
    tip_amount            = EXCLUDED.tip_amount,
    status                = EXCLUDED.status,
    total_amount          = EXCLUDED.total_amount,
    updated_at            = EXCLUDED.updated_at
  WHERE EXCLUDED.updated_at > transactions.updated_at;
END;
$$;

COMMIT;
