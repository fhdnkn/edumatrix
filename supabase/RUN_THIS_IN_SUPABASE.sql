CREATE OR REPLACE FUNCTION submit_attendance(
    p_university_id TEXT,
    p_course_id UUID,
    p_session_type TEXT,
    p_session_number INTEGER,
    p_device_info TEXT,  
    p_ip_address TEXT,   
    p_user_agent TEXT,   
    p_location JSONB DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_owner_id UUID;
    v_student_id UUID;
    v_student_name TEXT;
    v_existing_record UUID;
    v_conflicting_student_name TEXT;
    v_last_similar_login TIMESTAMP;
BEGIN
    -- 1. Get Course Info
    SELECT owner_id INTO v_owner_id FROM courses WHERE id = p_course_id;
    
    IF v_owner_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'message', 'المقرر غير موجود');
    END IF;

    -- 2. Get Student Info
    SELECT id, name INTO v_student_id, v_student_name
    FROM students
    WHERE university_id = p_university_id 
    LIMIT 1;

    IF v_student_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'message', 'الرقم الجامعي غير مسجل في النظام');
    END IF;

    -- 3. Check Enrollment
    IF NOT EXISTS (SELECT 1 FROM enrollments WHERE course_id = p_course_id AND student_id = v_student_id) THEN
        RETURN jsonb_build_object('success', false, 'message', 'هذا الطالب غير مسجل في المقرر من فضلك ارجع لدكتور المادة');
    END IF;

    -- 4. Check Duplicate Attendance (Same Student)
    SELECT id INTO v_existing_record
    FROM attendance_records
    WHERE course_id = p_course_id 
      AND student_id = v_student_id
      AND type = p_session_type
      AND (session_number = p_session_number OR session_number IS NULL);

    IF v_existing_record IS NOT NULL THEN
        RETURN jsonb_build_object('success', true, 'status', 'already_marked', 'message', 'تم تسجيل الحضور مسبقاً', 'student_name', v_student_name);
    END IF;

    -- 5. Security Check: Fingerprint (Prevents reuse of same browser session)
    SELECT s.name INTO v_conflicting_student_name
    FROM attendance_records ar
    JOIN students s ON s.id = ar.student_id
    WHERE ar.course_id = p_course_id
      AND ar.type = p_session_type
      AND (ar.session_number = p_session_number OR ar.session_number IS NULL)
      AND ar.device_id = p_device_info 
      AND ar.student_id != v_student_id
    LIMIT 1;

    IF v_conflicting_student_name IS NOT NULL THEN
        RETURN jsonb_build_object('success', false, 'message', 'عفواً، هذا الجهاز تم استخدامه بالفعل لتسجيل الطالب: ' || v_conflicting_student_name);
    END IF;

    -- 6. Security Check: Cooldown (Prevents Browser Switching Cheat)
    -- If same IP + same Model used < 2 mins ago by SOMEONE ELSE, reject.
    SELECT timestamp INTO v_last_similar_login
    FROM attendance_records
    WHERE course_id = p_course_id
      AND type = p_session_type
      AND (session_number = p_session_number OR session_number IS NULL)
      AND ip_address = p_ip_address
      AND user_agent = p_user_agent
    ORDER BY timestamp DESC
    LIMIT 1;

    IF v_last_similar_login IS NOT NULL AND (NOW() - v_last_similar_login) < INTERVAL '2 minutes' THEN
         RETURN jsonb_build_object('success', false, 'message', 'تم رصد تسجيل حديث من جهاز مطابق (نفس الموديل والشبكة). يرجى الانتظار 120 ثانية قبل المحاولة مرة أخرى.');
    END IF;

    -- 7. Record Attendance
    INSERT INTO attendance_records (
        course_id, student_id, date, status, type, session_number, 
        device_id, ip_address, user_agent, location, timestamp
    ) 
    VALUES (
        p_course_id, v_student_id, CURRENT_DATE, 'present', p_session_type, p_session_number, 
        p_device_info, p_ip_address, p_user_agent, p_location, NOW()
    );

    RETURN jsonb_build_object('success', true, 'status', 'marked', 'message', 'تم تسجيل الحضور بنجاح', 'student_name', v_student_name);

EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'message', 'حدث خطأ في النظام: ' || SQLERRM);
END;
$$;
