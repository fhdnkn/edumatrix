-- Add bind_student_device RPC
CREATE OR REPLACE FUNCTION bind_student_device(p_university_id TEXT, p_device_id TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    UPDATE students
    SET device_id = p_device_id
    WHERE university_id = p_university_id
    AND (device_id IS NULL OR device_id = p_device_id); -- Only bind if free or same
END;
$$;
