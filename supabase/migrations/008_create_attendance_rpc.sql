-- Create a secure function to submit attendance without exposing the students table
CREATE OR REPLACE FUNCTION submit_attendance(
  p_university_id TEXT,
  p_course_id UUID,
  p_session_type TEXT,
  p_session_number INTEGER,
  p_device_info TEXT DEFAULT NULL,
  p_ip_address TEXT DEFAULT NULL,
  p_location JSONB DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER -- Runs with privileges of the function creator (admin)
AS $$
DECLARE
  v_student_id UUID;
  v_student_name TEXT;
  v_existing_id UUID;
BEGIN
  -- 1. Find the student
  SELECT id, name INTO v_student_id, v_student_name
  FROM students
  WHERE university_id = p_university_id
  LIMIT 1;

  IF v_student_id IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'student_not_found',
      'message', 'رقم جامعي غير صحيح'
    );
  END IF;

  -- 2. Check for duplicate attendance
  SELECT id INTO v_existing_id
  FROM attendance_records
  WHERE course_id = p_course_id
    AND student_id = v_student_id
    AND type = p_session_type
    AND session_number = p_session_number;

  IF v_existing_id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'success', true,
      'status', 'already_marked',
      'student_name', v_student_name,
      'message', 'تم تسجيل الحضور مسبقاً'
    );
  END IF;

  -- 3. Insert new record
  INSERT INTO attendance_records (
    course_id,
    student_id,
    date,
    type,
    session_number,
    status,
    device_id,
    ip_address,
    location
  ) VALUES (
    p_course_id,
    v_student_id,
    CURRENT_DATE,
    p_session_type,
    p_session_number,
    'present',
    p_device_info,
    p_ip_address,
    p_location
  );

  -- 4. Return success
  RETURN jsonb_build_object(
    'success', true,
    'status', 'marked',
    'student_name', v_student_name,
    'message', 'تم تسجيل الحضور بنجاح'
  );

EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object(
    'success', false,
    'error', 'internal_error',
    'message', SQLERRM
  );
END;
$$;

-- Grant execute permission to public (anonymous users)
GRANT EXECUTE ON FUNCTION submit_attendance TO anon;
GRANT EXECUTE ON FUNCTION submit_attendance TO authenticated;
GRANT EXECUTE ON FUNCTION submit_attendance TO service_role;
