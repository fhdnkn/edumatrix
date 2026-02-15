-- Update submit_attendance function to show clearer error message for unregistered students
-- This migration updates the enrollment check message to guide students to contact the instructor

CREATE OR REPLACE FUNCTION submit_attendance(
    p_university_id TEXT,
    p_course_id UUID,
    p_session_type TEXT,
    p_session_number INTEGER,
    p_device_info TEXT,
    p_ip_address TEXT,
    p_location JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER -- Runs with privileges of the creator (admin) to bypass RLS for anonymous users
AS $$
DECLARE
    v_owner_id UUID;
    v_student_id UUID;
    v_student_name TEXT;
    v_existing_record UUID;
BEGIN
    -- 1. Get Course Owner
    SELECT owner_id INTO v_owner_id
    FROM courses
    WHERE id = p_course_id;

    IF v_owner_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'message', 'المقرر غير موجود');
    END IF;

    -- 2. Find Student
    SELECT id, name INTO v_student_id, v_student_name
    FROM students
    WHERE university_id = p_university_id AND owner_id = v_owner_id;

    IF v_student_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'message', 'الطالب غير مسجل في قائمة طلاب هذا المحاضر');
    END IF;

    -- 3. Check Enrollment
    IF NOT EXISTS (SELECT 1 FROM enrollments WHERE course_id = p_course_id AND student_id = v_student_id) THEN
        RETURN jsonb_build_object('success', false, 'message', 'هذا الطالب غير مسجل في المقرر من فضلك ارجع لدكتور المادة');
    END IF;

    -- 4. Check for Duplicate Attendance
    -- We check for the same session number OR week (assuming they map 1:1 for now)
    SELECT id INTO v_existing_record
    FROM attendance_records
    WHERE course_id = p_course_id 
      AND student_id = v_student_id
      AND type = p_session_type
      AND (session_number = p_session_number OR session_number IS NULL); -- Relaxed check

    IF v_existing_record IS NOT NULL THEN
        RETURN jsonb_build_object(
            'success', true, 
            'status', 'already_marked',
            'message', 'تم تسجيل الحضور مسبقاً',
            'student_name', v_student_name
        );
    END IF;

    -- 4.5 Check for Duplicate Device Usage (One Device = One Student per Session)
    IF EXISTS (
        SELECT 1 FROM attendance_records
        WHERE course_id = p_course_id
          AND type = p_session_type
          AND (session_number = p_session_number OR session_number IS NULL)
          AND device_id = p_device_info
          AND student_id != v_student_id -- Allow same student to re-submit (handled above), but block different student
    ) THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'عفواً، لا يمكن استخدام نفس الجهاز لتسجيل حضور طالب آخر.'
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

-- Grant execute permission to public (anonymous users)
GRANT EXECUTE ON FUNCTION submit_attendance(text, uuid, text, integer, text, text, jsonb) TO anon;
GRANT EXECUTE ON FUNCTION submit_attendance(text, uuid, text, integer, text, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION submit_attendance(text, uuid, text, integer, text, text, jsonb) TO service_role;
