-- Allow Admins to view ALL courses and enrollments
-- This fixes the issue where admins see "Unknown Course" because RLS hides the course data

-- 1. Update COURSES Policy
DROP POLICY IF EXISTS "Users can view own or collaborated courses" ON courses;

CREATE POLICY "Users can view own or collaborated courses"
  ON courses FOR SELECT
  USING (
    auth.uid() = owner_id 
    OR auth.email() = ANY(collaborators)
    OR EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );

-- 2. Update ENROLLMENTS Policy
DROP POLICY IF EXISTS "Users can view enrollments for their courses" ON enrollments;

CREATE POLICY "Users can view enrollments for their courses"
  ON enrollments FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM courses 
      WHERE courses.id = course_id 
      AND (
        courses.owner_id = auth.uid() 
        OR auth.email() = ANY(courses.collaborators)
        OR EXISTS (
          SELECT 1 FROM profiles
          WHERE profiles.id = auth.uid()
          AND profiles.role = 'admin'
        )
      )
    )
  );

SELECT 'Admin Access Policies Updated Successfully' as status;
