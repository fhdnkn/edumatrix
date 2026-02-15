-- ====================================
-- Quick Check: Verify Database Setup
-- ====================================
-- Run this query to see all tables:

SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public'
ORDER BY table_name;

-- Expected output (8 tables):
-- attendance_records
-- courses
-- enrollments
-- grade_items
-- profiles
-- sessions_metadata
-- student_grades
-- students

-- ====================================
-- If you see all 8 tables above, DATABASE IS READY! 
-- You can skip the rest and proceed with authentication testing.
-- ====================================

-- If some tables are missing, run these cleanup commands first:
-- DROP POLICY IF EXISTS "Users can view own profile" ON profiles CASCADE;
-- DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users CASCADE;
-- Then re-run the full migration.
