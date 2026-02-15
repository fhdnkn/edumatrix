-- Update submit_attendance_mobile to handle 'absent' to 'present' updates
CREATE OR REPLACE FUNCTION public.submit_attendance_mobile(
    p_university_id text,
    p_course_id uuid,
    p_session_type text,
    p_session_number integer,
    p_device_info text,
    p_device_name text,
    p_ip_address text,
    p_location jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_student_id uuid;
    v_student_name text;
    v_stored_device_id text;
    v_owner_id uuid;
    v_existing_record_id uuid;
    v_existing_status text;
BEGIN
    -- 1. Verify Course Owner
    SELECT owner_id INTO v_owner_id
    FROM public.courses
    WHERE id = p_course_id;

    IF v_owner_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'message', 'المقرر غير موجود');
    END IF;

    -- 2. Find Student
    SELECT s.id, s.name, s.device_id INTO v_student_id, v_student_name, v_stored_device_id
    FROM public.students s
    INNER JOIN public.enrollments e ON s.id = e.student_id
    WHERE s.university_id = p_university_id 
    AND e.course_id = p_course_id
    LIMIT 1;

    IF v_student_id IS NULL THEN
        IF EXISTS (SELECT 1 FROM public.students WHERE university_id = p_university_id) THEN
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

    -- 3.5 AUTO-BIND DEVICE IF NULL
    IF v_stored_device_id IS NULL THEN
        UPDATE public.students 
        SET device_id = p_device_info 
        WHERE id = v_student_id;
    END IF;

    -- 4. Check for Existing Record AND its Status
    SELECT id, status INTO v_existing_record_id, v_existing_status
    FROM public.attendance_records
    WHERE course_id = p_course_id 
      AND student_id = v_student_id
      AND type = p_session_type
      AND (session_number = p_session_number OR session_number IS NULL)
      AND date = CURRENT_DATE;

    IF v_existing_record_id IS NOT NULL THEN
        -- CRITICAL FIX: If status is 'absent', logic implies a late arrival or re-scan -> Update to 'present'
        IF v_existing_status = 'absent' THEN
            UPDATE public.attendance_records
            SET status = 'present',
                timestamp = NOW(),
                device_id = p_device_info,
                device_name = p_device_name,
                ip_address = p_ip_address,
                location = p_location
            WHERE id = v_existing_record_id;

            RETURN jsonb_build_object(
                'success', true,
                'status', 'updated',
                'message', 'تم تحويل الحالة من غياب إلى حضور',
                'student_name', v_student_name
            );
        ELSE
            -- Already present (or excused, etc.)
            RETURN jsonb_build_object(
                'success', true, 
                'status', 'already_marked',
                'message', 'تم تسجيل الحضور مسبقاً',
                'student_name', v_student_name
            );
        END IF;
    END IF;

    -- 5. Insert New Attendance Record (if no record exists)
    INSERT INTO public.attendance_records (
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
