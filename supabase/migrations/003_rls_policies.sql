-- ====================================
-- STEP 3: ENABLE RLS AND CREATE POLICIES
-- Run this AFTER tables are created successfully
-- ====================================

-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE grade_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_grades ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions_metadata ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist (cleanup)
DO $$ 
BEGIN
  DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
  DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
  DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;
  
  DROP POLICY IF EXISTS "Users can view own or collaborated courses" ON courses;
  DROP POLICY IF EXISTS "Users can insert own courses" ON courses;
  DROP POLICY IF EXISTS "Users can update own courses" ON courses;
  DROP POLICY IF EXISTS "Users can delete own courses" ON courses;
  
  DROP POLICY IF EXISTS "Users can view own students" ON students;
  DROP POLICY IF EXISTS "Users can insert own students" ON students;
  DROP POLICY IF EXISTS "Users can update own students" ON students;
  DROP POLICY IF EXISTS "Users can delete own students" ON students;
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- Profiles policies
CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- Courses policies
CREATE POLICY "Users can view own or collaborated courses"
  ON courses FOR SELECT
  USING (
    auth.uid() = owner_id 
    OR auth.email() = ANY(collaborators)
  );

CREATE POLICY "Users can insert own courses"
  ON courses FOR INSERT
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Users can update own courses"
  ON courses FOR UPDATE
  USING (auth.uid() = owner_id);

CREATE POLICY "Users can delete own courses"
  ON courses FOR DELETE
  USING (auth.uid() = owner_id);

-- Students policies
CREATE POLICY "Users can view own students"
  ON students FOR SELECT
  USING (auth.uid() = owner_id);

CREATE POLICY "Users can insert own students"
  ON students FOR INSERT
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Users can update own students"
  ON students FOR UPDATE
  USING (auth.uid() = owner_id);

CREATE POLICY "Users can delete own students"
  ON students FOR DELETE
  USING (auth.uid() = owner_id);

-- Enrollments policies
CREATE POLICY "Users can view enrollments for their courses"
  ON enrollments FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM courses 
      WHERE courses.id = course_id 
      AND (courses.owner_id = auth.uid() OR auth.email() = ANY(courses.collaborators))
    )
  );

CREATE POLICY "Users can insert enrollments for their courses"
  ON enrollments FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM courses 
      WHERE courses.id = course_id 
      AND courses.owner_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete enrollments for their courses"
  ON enrollments FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM courses 
      WHERE courses.id = course_id 
      AND courses.owner_id = auth.uid()
    )
  );

-- Continue with other tables...
-- Attendance, Grades, Sessions policies similar pattern

SELECT 'RLS Policies Created Successfully!' as status;
