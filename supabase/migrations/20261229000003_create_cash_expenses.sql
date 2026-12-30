-- =============================================================================
-- Migration: 20261229000003_create_cash_expenses.sql
-- Commit 13: Create cash_expenses table for Petty Cash tracking per shift
-- Gap: G-12 (Shift Cash History, Variance & Petty Cash)
-- Safe & idempotent: uses CREATE TABLE IF NOT EXISTS and does not alter
-- existing transactions or cash_shifts rows.
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.cash_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shift_id UUID NOT NULL REFERENCES public.cash_shifts(id) ON DELETE CASCADE,
  amount NUMERIC(12,2) NOT NULL CONSTRAINT chk_cash_expense_positive CHECK (amount > 0),
  category VARCHAR(50) NOT NULL DEFAULT 'Operasional'
    CONSTRAINT chk_cash_expense_category CHECK (
      category IN ('Operasional', 'Perlengkapan', 'Transport', 'Konsumsi', 'Lainnya')
    ),
  note TEXT NULL,
  recorded_by UUID NULL REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cash_expenses_shift_id
  ON public.cash_expenses (shift_id);

CREATE INDEX IF NOT EXISTS idx_cash_expenses_created_at
  ON public.cash_expenses (created_at DESC);

-- Enable Row Level Security
ALTER TABLE public.cash_expenses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owner and Kasir can read cash_expenses" ON public.cash_expenses;
CREATE POLICY "Owner and Kasir can read cash_expenses"
ON public.cash_expenses FOR SELECT
TO authenticated
USING (get_current_user_role() IN ('Owner/Manager', 'Kasir/Front Desk'));

DROP POLICY IF EXISTS "Owner and Kasir can insert cash_expenses" ON public.cash_expenses;
CREATE POLICY "Owner and Kasir can insert cash_expenses"
ON public.cash_expenses FOR INSERT
TO authenticated
WITH CHECK (get_current_user_role() IN ('Owner/Manager', 'Kasir/Front Desk'));

DROP POLICY IF EXISTS "Owner can delete cash_expenses" ON public.cash_expenses;
CREATE POLICY "Owner can delete cash_expenses"
ON public.cash_expenses FOR DELETE
TO authenticated
USING (get_current_user_role() = 'Owner/Manager');

-- Attach audit trigger if universal audit function exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc WHERE proname = 'fn_log_table_activity'
  ) THEN
    DROP TRIGGER IF EXISTS trg_audit_cash_expenses ON public.cash_expenses;
    CREATE TRIGGER trg_audit_cash_expenses
    AFTER INSERT OR UPDATE OR DELETE ON public.cash_expenses
    FOR EACH ROW EXECUTE FUNCTION fn_log_table_activity();
  END IF;
END $$;

COMMIT;
