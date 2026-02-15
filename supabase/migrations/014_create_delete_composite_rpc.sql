-- Function to delete attendance by composite key securely (bypassing RLS)
-- This handles cases where the ID might be unknown or mismatched, but we know the student/session.

CREATE OR REPLACE FUNCTION delete_attendance_composite_secure(
  p_course_id UUID,
  p_student_id UUID,
  p_type TEXT,
  p_session_number INTEGER
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted BOOLEAN;
BEGIN
  DELETE FROM attendance_records 
  WHERE course_id = p_course_id 
  AND student_id = p_student_id 
  AND type = p_type 
  AND (session_number = p_session_number OR week = p_session_number);
  
  RETURN FOUND;
END;
$$;
