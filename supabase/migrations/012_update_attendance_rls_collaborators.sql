-- Update RLS Policies for attendance_records to allow collaborators

-- Drop existing policies
DROP POLICY IF EXISTS "Users can insert attendance for their courses" ON attendance_records;
DROP POLICY IF EXISTS "Users can update attendance for their courses" ON attendance_records;
DROP POLICY IF EXISTS "Users can delete attendance for their courses" ON attendance_records;

-- 2. Insert Policy (allow owner OR collaborator)
CREATE POLICY "Users can insert attendance for their courses"
  ON attendance_records FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM courses 
      WHERE courses.id = course_id 
      AND (courses.owner_id = auth.uid() OR auth.email() = ANY(courses.collaborators))
    )
  );

-- 3. Update Policy (allow owner OR collaborator)
CREATE POLICY "Users can update attendance for their courses"
  ON attendance_records FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM courses 
      WHERE courses.id = course_id 
      AND (courses.owner_id = auth.uid() OR auth.email() = ANY(courses.collaborators))
    )
  );

-- 4. Delete Policy (allow owner OR collaborator)
CREATE POLICY "Users can delete attendance for their courses"
  ON attendance_records FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM courses 
      WHERE courses.id = course_id 
      AND (courses.owner_id = auth.uid() OR auth.email() = ANY(courses.collaborators))
    )
  );
