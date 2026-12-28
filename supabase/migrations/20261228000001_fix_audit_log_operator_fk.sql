-- =============================================================================
-- Migration: 20261228000001_fix_audit_log_operator_fk.sql
-- Commit 6: Prevent audit_logs_performed_by_fkey violation when auth.uid() is a
-- shared terminal Supabase Auth account (not in public.users), and restore any
-- transactions that had void_reason set while stuck in 'Draft'.
-- =============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.fn_log_table_activity()
RETURNS TRIGGER AS $$
DECLARE
    v_user_id UUID;
BEGIN
    IF TG_TABLE_NAME = 'transactions' THEN
        v_user_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.processed_by ELSE NEW.processed_by END;
    ELSIF TG_TABLE_NAME = 'cash_shifts' THEN
        v_user_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.cashier_id ELSE NEW.cashier_id END;
    ELSE
        BEGIN
            v_user_id := current_setting('app.current_operator_id', true)::UUID;
        EXCEPTION WHEN OTHERS THEN
            v_user_id := NULL;
        END;
        IF v_user_id IS NULL THEN
            BEGIN
                v_user_id := auth.uid();
            EXCEPTION WHEN OTHERS THEN
                v_user_id := NULL;
            END;
        END IF;
    END IF;

    -- Ensure v_user_id exists in public.users so shared terminal auth.uid() never violates FK
    IF v_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.users WHERE id = v_user_id) THEN
        v_user_id := NULL;
    END IF;

    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.audit_logs (table_name, record_id, action, new_value, performed_by)
        VALUES (TG_TABLE_NAME, NEW.id, 'INSERT', row_to_json(NEW)::JSONB, v_user_id);
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        INSERT INTO public.audit_logs (table_name, record_id, action, old_value, new_value, performed_by)
        VALUES (TG_TABLE_NAME, NEW.id, 'UPDATE', row_to_json(OLD)::JSONB, row_to_json(NEW)::JSONB, v_user_id);
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        INSERT INTO public.audit_logs (table_name, record_id, action, old_value, performed_by)
        VALUES (TG_TABLE_NAME, OLD.id, 'DELETE', row_to_json(OLD)::JSONB, v_user_id);
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Restore status = 'Voided' for rows that have void_reason / voided_at but were overwritten to 'Draft'
UPDATE public.transactions
SET status = 'Voided'
WHERE status = 'Draft' AND (void_reason IS NOT NULL OR voided_at IS NOT NULL);

COMMIT;
