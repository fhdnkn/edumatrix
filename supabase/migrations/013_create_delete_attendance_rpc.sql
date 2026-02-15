-- Function to delete attendance securely (bypassing RLS)
-- This function runs with the privileges of the creator (SECURITY DEFINER),
-- effectively bypassing Row Level Security policies for the user calling it.

CREATE OR REPLACE FUNCTION delete_attendance_record_secure(p_record_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM attendance_records WHERE id = p_record_id;
  RETURN FOUND; -- Returns true if a row was deleted, false otherwise
END;
$$;
