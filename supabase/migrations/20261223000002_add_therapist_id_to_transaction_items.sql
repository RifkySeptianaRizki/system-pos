-- =============================================================================
-- Migration: 20261223000002_add_therapist_id_to_transaction_items.sql
-- Commit 4: Assign Kapster (therapist_id) per item in transaction_items.
-- Safe & nullable so existing transactions remain intact.
-- =============================================================================

BEGIN;

ALTER TABLE public.transaction_items
  ADD COLUMN IF NOT EXISTS therapist_id UUID NULL REFERENCES public.therapists(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_transaction_items_therapist_id
  ON public.transaction_items (therapist_id)
  WHERE therapist_id IS NOT NULL;

COMMIT;
