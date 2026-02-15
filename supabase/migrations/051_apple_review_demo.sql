-- Create Demo Data for Apple Review
-- ============================================================
-- PRE-FLIGHT CHECK: Ensure Tables Exist (Fixes 'relation does not exist' error)
-- ============================================================

-- 1. Courses Table
CREATE TABLE IF NOT EXISTS public.courses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID REFERENCES auth.users ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  department TEXT,
  collaborators TEXT[] DEFAULT '{}',
  attendance_weights JSONB DEFAULT '{"lecture": 1, "section": 1, "lab": 1}',
  warning_thresholds JSONB DEFAULT '{"warning1": 2, "warning2": 4, "deprivation": 6}',
  structure TEXT DEFAULT 'lecture_section',
  start_dates JSONB DEFAULT '{}',
  grading_rules JSONB DEFAULT '{}',
  category_caps JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Students Table
CREATE TABLE IF NOT EXISTS public.students (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID REFERENCES auth.users ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  university_id TEXT NOT NULL,
  email TEXT,
  password_text TEXT,
  device_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(owner_id, university_id)
);

-- 3. Enrollments Table
CREATE TABLE IF NOT EXISTS public.enrollments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  course_id UUID REFERENCES public.courses ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES public.students ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(course_id, student_id)
);

-- 4. Attendance Records Table
CREATE TABLE IF NOT EXISTS public.attendance_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  course_id UUID REFERENCES public.courses ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES public.students ON DELETE CASCADE NOT NULL,
  date DATE NOT NULL,
  status TEXT CHECK (status IN ('present', 'absent', 'excused')) NOT NULL,
  type TEXT CHECK (type IN ('lecture', 'section', 'lab')) NOT NULL,
  session_number INTEGER,
  device_name TEXT,
  device_id TEXT,
  timestamp TIMESTAMPTZ,
  ip_address TEXT,
  location JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- DEMO DATA INSERTION (Robust with User Check)
-- ============================================================

DO $$
DECLARE
    v_owner_id uuid;
    v_student_id uuid;
BEGIN
    -- 1. Get an existing user ID to be the owner
    SELECT id INTO v_owner_id FROM auth.users LIMIT 1;
    
    -- If NO user exists (fresh database), create a dummy admin
    IF v_owner_id IS NULL THEN
        v_owner_id := '00000000-0000-0000-0000-000000000001';
        INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, recovery_sent_at, last_sign_in_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
        VALUES (
            v_owner_id, 
            '00000000-0000-0000-0000-000000000000', 
            'authenticated', 
            'authenticated', 
            'admin@edumatrix.demo', 
            '$2a$10$abcdefghijklmnopqrstuvwxyz123456', -- dummy hash
            NOW(), NULL, NULL, 
            '{"provider":"email","providers":["email"]}', 
            '{}', NOW(), NOW(), '', '', '', ''
        );
    END IF;

    -- 2. Create Demo Course
    INSERT INTO public.courses (id, name, code, owner_id)
    VALUES (
        '123e4567-e89b-12d3-a456-426614174000',
        'Apple Review Demo Course',
        'DEMO101',
        v_owner_id
    ) ON CONFLICT (id) DO UPDATE 
    SET name = 'Apple Review Demo Course', owner_id = v_owner_id;

    -- 2.1 Add missing columns if they don't exist (Fixes 'column does not exist' error)
    BEGIN
        ALTER TABLE public.students ADD COLUMN IF NOT EXISTS email TEXT;
        ALTER TABLE public.students ADD COLUMN IF NOT EXISTS password_text TEXT;
    EXCEPTION
        WHEN OTHERS THEN NULL; -- Ignore if fails
    END;

    -- 3. Create Demo Student
    INSERT INTO public.students (name, university_id, email, password_text, owner_id)
    VALUES (
        'Apple Reviewer',
        '20249999',
        'review@apple.com',
        'apple123',
        v_owner_id
    ) ON CONFLICT (owner_id, university_id) DO NOTHING;

    -- Retrieve student ID properly for enrollment
    SELECT id INTO v_student_id FROM public.students WHERE university_id = '20249999';

    -- 4. Enroll Student in Course
    INSERT INTO public.enrollments (student_id, course_id)
    VALUES (
        v_student_id,
        '123e4567-e89b-12d3-a456-426614174000'
    ) ON CONFLICT (student_id, course_id) DO NOTHING;

END $$;


-- 4. Update submit_attendance_mobile to bypass device check for Demo User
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
    v_existing_record uuid;
BEGIN
    -- 1. Verify Course Owner
    SELECT owner_id INTO v_owner_id
    FROM public.courses
    WHERE id = p_course_id;

    IF v_owner_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'message', 'المقرر غير موجود');
    END IF;

    -- 2. Find Student and their stored device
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

    -- SPECIAL BYPASS FOR DEMO USER (Apple Reviewer)
    -- Allow them to switch devices freely to prevent rejection during testing
    IF p_university_id = '20249999' THEN
         UPDATE public.students 
         SET device_id = p_device_info 
         WHERE id = v_student_id;
         -- Treat as matched
         v_stored_device_id := p_device_info; 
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

    -- 4. Check for Duplicate Attendance
    SELECT id INTO v_existing_record
    FROM public.attendance_records
    WHERE course_id = p_course_id 
      AND student_id = v_student_id
      AND type = p_session_type
      AND (session_number = p_session_number OR session_number IS NULL)
      AND date = CURRENT_DATE;

    IF v_existing_record IS NOT NULL THEN
        RETURN jsonb_build_object(
            'success', true, 
            'status', 'already_marked',
            'message', 'تم تسجيل الحضور مسبقاً',
            'student_name', v_student_name
        );
    END IF;

    -- 5. Insert Attendance Record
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
