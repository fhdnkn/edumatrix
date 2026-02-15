-- Update RLS policy for students to allow visibility through enrollments
-- This fixes the issue where students might be hidden even if enrolled in a user's course

-- Drop existing policy
DROP POLICY IF EXISTS "Users can view own students" ON students;

-- Create comprehensive view policy
DROP POLICY IF EXISTS "Users can view accessible students" ON students;
CREATE POLICY "Users can view accessible students"
  ON students FOR SELECT
  USING (
    -- User owns the student record
    auth.uid() = owner_id
    OR
    -- OR User has access to a course the student is enrolled in
    EXISTS (
      SELECT 1 FROM enrollments e
      JOIN courses c ON e.course_id = c.id
      WHERE e.student_id = students.id
      AND (
        c.owner_id = auth.uid() 
        OR 
        auth.email() = ANY(c.collaborators)
      )
    )
  );

-- Also ensure enrollments are visible (reinforcing existing policy)
DROP POLICY IF EXISTS "Users can view enrollments for their courses" ON enrollments;

CREATE POLICY "Users can view enrollments for their courses"
  ON enrollments FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM courses 
      WHERE courses.id = course_id 
      AND (courses.owner_id = auth.uid() OR auth.email() = ANY(courses.collaborators))
    )
  );

SELECT 'Students RLS Policy Updated Successfully' as status;
