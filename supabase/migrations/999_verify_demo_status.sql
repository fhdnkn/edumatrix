-- VERIFICATION SCRIPT
-- Run this in Supabase SQL Editor to confirm everything is ready.

SELECT '1. Checking Course...' as check_step;
SELECT id, name, code, owner_id FROM public.courses WHERE id = '123e4567-e89b-12d3-a456-426614174000';

SELECT '2. Checking Student...' as check_step;
SELECT id, name, university_id, device_id FROM public.students WHERE university_id = '20249999';

SELECT '3. Checking Enrollment...' as check_step;
SELECT * FROM public.enrollments 
WHERE student_id = (SELECT id FROM public.students WHERE university_id = '20249999')
AND course_id = '123e4567-e89b-12d3-a456-426614174000';

SELECT '4. Checking Function Bypasses...' as check_step;
-- This checks if the specific bypass ID is present in the function source code
SELECT routintes.routine_name, 'Bypass Code Found' as status
FROM information_schema.routines routintes
WHERE routintes.routine_name = 'submit_attendance_mobile'
AND routintes.routine_definition LIKE '%20249999%';
