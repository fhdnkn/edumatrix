-- 1. Add device_id to students table for permanent binding
ALTER TABLE students ADD COLUMN IF NOT EXISTS device_id TEXT;

-- 2. Update unlink_student_device to clear this new binding
CREATE OR REPLACE FUNCTION unlink_student_device(p_student_id UUID, p_device_id TEXT)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
AS $$
  -- Clear attendance history (existing logic)
  UPDATE attendance_records
  SET device_id = NULL, device_name = NULL
  WHERE student_id = p_student_id AND device_id = p_device_id;

  -- Clear permanent binding
  UPDATE students
  SET device_id = NULL
  WHERE id = p_student_id AND device_id = p_device_id;
$$;

-- 3. Create RPC for Mobile App to check status
-- This helps the app know if it needs to clear its local storage
CREATE OR REPLACE FUNCTION check_device_binding(p_university_id TEXT, p_device_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_student_id UUID;
    v_stored_device_id TEXT;
BEGIN
    SELECT id, device_id INTO v_student_id, v_stored_device_id
    FROM students
    WHERE university_id = p_university_id;

    IF v_student_id IS NULL THEN
        RETURN jsonb_build_object('status', 'not_found');
    END IF;

    IF v_stored_device_id IS NULL THEN
        -- Student exists but has no device bound.
        -- This implies 'unbound' (wiped by admin) or 'new'.
        RETURN jsonb_build_object('status', 'unbound');
    ELSIF v_stored_device_id = p_device_id THEN
        RETURN jsonb_build_object('status', 'bound');
    ELSE
        RETURN jsonb_build_object('status', 'mismatch');
    END IF;
END;
$$;

-- 4. Update submit_attendance to ENFORCE binding
-- This ensures that once bound, a different device cannot be used (unless unlinked)

-- (We need to redefine the full function from 033)
CREATE OR REPLACE FUNCTION submit_attendance(
    p_university_id TEXT,
    p_course_id UUID,
    p_session_type TEXT,
    p_session_number INTEGER,
    p_device_info TEXT,
    p_device_name TEXT,
    p_ip_address TEXT,
    p_location JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_owner_id UUID;
    v_student_id UUID;
    v_student_name TEXT;
    v_stored_device_id TEXT;  -- New Variable
    v_existing_record UUID;
BEGIN
    -- 1. Get Course Owner
    SELECT owner_id INTO v_owner_id
    FROM courses
    WHERE id = p_course_id;

    IF v_owner_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'message', 'المقرر غير موجود');
    END IF;

    -- 2. Find Student via Enrollment
    SELECT s.id, s.name, s.device_id INTO v_student_id, v_student_name, v_stored_device_id
    FROM students s
    INNER JOIN enrollments e ON s.id = e.student_id
    WHERE s.university_id = p_university_id 
    AND e.course_id = p_course_id
    LIMIT 1;

    IF v_student_id IS NULL THEN
        IF EXISTS (SELECT 1 FROM students WHERE university_id = p_university_id) THEN
            RETURN jsonb_build_object('success', false, 'message', 'الطالب غير مسجل في هذا المقرر الدراسي');
        ELSE
            RETURN jsonb_build_object('success', false, 'message', 'رقم الطالب غير موجود في النظام');
        END IF;
    END IF;

    -- 3. CHECK DEVICE BINDING
    IF v_stored_device_id IS NOT NULL AND v_stored_device_id != p_device_info THEN
        RETURN jsonb_build_object(
            'success', false, 
            'message', 'عفواً، هذا الحساب مرتبط بجهاز آخر. يجب فك ارتباط الجهاز أولاً عن طريق مسؤول النظام.'
        );
    END IF;

    -- 3.5 BIND DEVICE IF NULL (First use)
    IF v_stored_device_id IS NULL THEN
        UPDATE students 
        SET device_id = p_device_info 
        WHERE id = v_student_id;
    END IF;

    -- 4. Check for Duplicate Attendance
    SELECT id INTO v_existing_record
    FROM attendance_records
    WHERE course_id = p_course_id 
      AND student_id = v_student_id
      AND type = p_session_type
      AND (session_number = p_session_number OR session_number IS NULL);

    IF v_existing_record IS NOT NULL THEN
        RETURN jsonb_build_object(
            'success', true, 
            'status', 'already_marked',
            'message', 'تم تسجيل الحضور مسبقاً',
            'student_name', v_student_name
        );
    END IF;

    -- 5. Insert Attendance Record
    INSERT INTO attendance_records (
        course_id,
        student_id,
        date,
        status,
        type,
        session_number,
        device_id,
        device_name,
        ip_address,
        location,
        timestamp
    ) VALUES (
        p_course_id,
        v_student_id,
        CURRENT_DATE,
        'present',
        p_session_type,
        p_session_number,
        p_device_info,
        p_device_name,
        p_ip_address,
        p_location,
        NOW()
    );

    RETURN jsonb_build_object(
        'success', true,
        'status', 'marked',
        'message', 'تم تسجيل الحضور بنجاح',
        'student_name', v_student_name
    );

EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'message', 'حدث خطأ في النظام: ' || SQLERRM);
END;
$$;
