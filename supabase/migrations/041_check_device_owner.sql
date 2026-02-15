-- ==========================================
-- CHECK DEVICE OWNER RPC
-- ==========================================

CREATE OR REPLACE FUNCTION public.check_device_owner(p_device_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_student_name TEXT;
    v_university_id TEXT;
BEGIN
    SELECT name, university_id INTO v_student_name, v_university_id
    FROM public.students
    WHERE device_id = p_device_id
    LIMIT 1;

    IF v_student_name IS NOT NULL THEN
        RETURN jsonb_build_object(
            'is_bound', true,
            'student_name', v_student_name,
            'university_id', v_university_id
        );
    ELSE
        RETURN jsonb_build_object('is_bound', false);
    END IF;
END;
$$;
