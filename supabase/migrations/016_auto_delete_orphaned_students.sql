-- Trigger to auto-delete orphaned students when a course is deleted
-- A student is orphaned if they have no enrollments in any other courses

-- Function to clean up orphaned students
CREATE OR REPLACE FUNCTION cleanup_orphaned_students()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Delete students who no longer have any enrollments
  DELETE FROM students
  WHERE id IN (
    SELECT s.id
    FROM students s
    LEFT JOIN enrollments e ON s.id = e.student_id
    WHERE e.student_id IS NULL
  );
  
  RETURN OLD;
END;
$$;

-- Create trigger that fires AFTER a course is deleted
DROP TRIGGER IF EXISTS trigger_cleanup_orphaned_students ON courses;

CREATE TRIGGER trigger_cleanup_orphaned_students
AFTER DELETE ON courses
FOR EACH ROW
EXECUTE FUNCTION cleanup_orphaned_students();

-- Note: This trigger will automatically:
-- 1. Fire when a course is deleted
-- 2. Find all students with no enrollments (orphaned)
-- 3. Delete those students from the database
