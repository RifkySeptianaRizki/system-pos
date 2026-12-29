-- =============================================================================
-- Migration: Lock audit_logs as strictly append-only (Gap G-11)
-- Ensures audit trail entries cannot be updated, deleted, or truncated
-- by any authenticated client (including Owner/Manager or Kasir).
-- Inserts continue to work via SECURITY DEFINER triggers (fn_log_table_activity).
-- =============================================================================

BEGIN;

-- 1. Replace FOR ALL policy with read-only SELECT policy for Owner/Manager
DROP POLICY IF EXISTS "Owner full control on audit_logs" ON audit_logs;
DROP POLICY IF EXISTS "Owner read-only on audit_logs" ON audit_logs;

CREATE POLICY "Owner read-only on audit_logs"
ON audit_logs FOR SELECT
TO authenticated
USING (get_current_user_role() = 'Owner/Manager');

-- 2. Revoke mutating privileges from client roles
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE audit_logs FROM anon, authenticated;

-- 3. Database-level trigger guard to enforce append-only immutability
CREATE OR REPLACE FUNCTION fn_prevent_audit_log_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is strictly append-only: % operations are prohibited.', TG_OP
    USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS trg_lock_audit_logs_append_only ON audit_logs;
CREATE TRIGGER trg_lock_audit_logs_append_only
BEFORE UPDATE OR DELETE ON audit_logs
FOR EACH ROW EXECUTE FUNCTION fn_prevent_audit_log_mutation();

COMMIT;
