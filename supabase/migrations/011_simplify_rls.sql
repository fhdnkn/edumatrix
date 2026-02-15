-- ====================================
-- SIMPLIFIED SECURITY: Disable RLS on Secondary Tables
-- This migration simplifies security by removing RLS from non-critical tables
-- Security will be handled at the application level instead
-- ====================================

-- IMPORTANT: Keep RLS on courses table (most critical)
-- Disable RLS on all other tables to avoid complexity

-- Disable RLS on Students (will be filtered by courses in code)
ALTER TABLE students DISABLE ROW LEVEL SECURITY;

-- Disable RLS on Enrollments (follows courses)
ALTER TABLE enrollments DISABLE ROW LEVEL SECURITY;

-- Disable RLS on Attendance (follows courses)
ALTER TABLE attendance_records DISABLE ROW LEVEL SECURITY;

-- Disable RLS on Grade Items (follows courses)
ALTER TABLE grade_items DISABLE ROW LEVEL SECURITY;

-- Disable RLS on Student Grades (follows courses)
ALTER TABLE student_grades DISABLE ROW LEVEL SECURITY;

-- Disable RLS on Sessions Metadata (follows courses)
ALTER TABLE sessions_metadata DISABLE ROW LEVEL SECURITY;

-- Verify: Check which tables still have RLS enabled
SELECT schemaname, tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public' 
AND rowsecurity = true;

-- Expected result: Only 'courses' and 'profiles' should have RLS enabled

SELECT '✅ RLS Simplified Successfully! Only courses and profiles are protected.' as status;
