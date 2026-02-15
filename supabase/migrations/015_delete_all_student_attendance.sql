-- Function to unenroll students from a course and delete their attendance records
-- If a student is not enrolled in any other courses, they will be deleted from the students table
-- This removes students from the current course only, not from other courses

CREATE OR REPLACE FUNCTION unenroll_students_from_course(
  p_course_id UUID,
  p_student_ids UUID[]
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_attendance_deleted INTEGER;
  v_enrollments_deleted INTEGER;
  v_students_deleted INTEGER := 0;
  v_student_id UUID;
  v_other_enrollments INTEGER;
BEGIN
  -- Delete all attendance records for these students in this course
  DELETE FROM attendance_records 
  WHERE course_id = p_course_id 
  AND student_id = ANY(p_student_ids);
  GET DIAGNOSTICS v_attendance_deleted = ROW_COUNT;
  
  -- Delete enrollments (unenroll from course)
  DELETE FROM enrollments
  WHERE course_id = p_course_id
  AND student_id = ANY(p_student_ids);
  GET DIAGNOSTICS v_enrollments_deleted = ROW_COUNT;
  
  -- Check each student: if they have no other enrollments, delete them from students table
  FOREACH v_student_id IN ARRAY p_student_ids
  LOOP
    -- Count remaining enrollments for this student
    SELECT COUNT(*) INTO v_other_enrollments
    FROM enrollments
    WHERE student_id = v_student_id;
    
    -- If no enrollments left, delete the student
    IF v_other_enrollments = 0 THEN
      DELETE FROM students WHERE id = v_student_id;
      v_students_deleted := v_students_deleted + 1;
    END IF;
  END LOOP;
  
  -- Return summary
  RETURN json_build_object(
    'attendance_deleted', v_attendance_deleted,
    'enrollments_deleted', v_enrollments_deleted,
    'students_deleted', v_students_deleted
  );
END;
$$;
