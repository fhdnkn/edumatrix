-- Enable Realtime for attendance_records
-- We use a DO block to avoid errors if the table is already in the publication
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
    AND schemaname = 'public'
    AND tablename = 'attendance_records'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE attendance_records;
  END IF;
END $$;

-- RLS Policies for attendance_records

-- Drop existing policies to avoid "already exists" errors
DROP POLICY IF EXISTS "Users can view attendance for their courses" ON attendance_records;
DROP POLICY IF EXISTS "Users can insert attendance for their courses" ON attendance_records;
DROP POLICY IF EXISTS "Users can update attendance for their courses" ON attendance_records;
DROP POLICY IF EXISTS "Users can delete attendance for their courses" ON attendance_records;

-- 1. View Policy
CREATE POLICY "Users can view attendance for their courses"
  ON attendance_records FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM courses 
      WHERE courses.id = course_id 
      AND (courses.owner_id = auth.uid() OR auth.email() = ANY(courses.collaborators))
    )
  );

-- 2. Insert Policy (for manual marking)
CREATE POLICY "Users can insert attendance for their courses"
  ON attendance_records FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM courses 
      WHERE courses.id = course_id 
      AND courses.owner_id = auth.uid()
    )
  );

-- 3. Update Policy
CREATE POLICY "Users can update attendance for their courses"
  ON attendance_records FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM courses 
      WHERE courses.id = course_id 
      AND courses.owner_id = auth.uid()
    )
  );

-- 4. Delete Policy
CREATE POLICY "Users can delete attendance for their courses"
  ON attendance_records FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM courses 
      WHERE courses.id = course_id 
      AND courses.owner_id = auth.uid()
    )
  );
