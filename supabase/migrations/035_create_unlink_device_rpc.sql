-- Create RPC to unlink a specific device from a student
-- This removes the device_id and device_name from all attendance records
-- for a specific student that match the given device_id.

CREATE OR REPLACE FUNCTION unlink_student_device(p_student_id UUID, p_device_id TEXT)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
AS $$
  UPDATE attendance_records
  SET device_id = NULL, device_name = NULL
  WHERE student_id = p_student_id AND device_id = p_device_id;
$$;
