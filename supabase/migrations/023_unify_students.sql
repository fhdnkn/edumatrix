-- Migration to Unify Duplicate Students and Enforce Global Uniqueness
-- This script merges duplicate students (same university_id) into a single record
-- and updates the unique constraint to be global (university_id only).

DO $$
DECLARE
    r RECORD;
    primary_id UUID;
    secondary_id UUID;
    secondary_ids UUID[];
BEGIN
    -- Loop through all university_ids that have duplicates
    FOR r IN 
        SELECT university_id 
        FROM students 
        GROUP BY university_id 
        HAVING COUNT(*) > 1
    LOOP
        RAISE NOTICE 'Processing duplicates for University ID: %', r.university_id;

        -- Select the primary student (e.g., the oldest one)
        SELECT id INTO primary_id
        FROM students
        WHERE university_id = r.university_id
        ORDER BY created_at ASC
        LIMIT 1;

        -- Get all other IDs
        SELECT array_agg(id) INTO secondary_ids
        FROM students
        WHERE university_id = r.university_id
        AND id != primary_id;

        IF secondary_ids IS NOT NULL THEN
            FOREACH secondary_id IN ARRAY secondary_ids
            LOOP
                RAISE NOTICE 'Merging student % into %', secondary_id, primary_id;

                -- 1. Update Enrollments
                -- Move enrollments to primary if not already enrolled
                UPDATE enrollments
                SET student_id = primary_id
                WHERE student_id = secondary_id
                AND NOT EXISTS (
                    SELECT 1 FROM enrollments e2
                    WHERE e2.student_id = primary_id
                    AND e2.course_id = enrollments.course_id
                );
                -- Delete remaining duplicate enrollments (already exist on primary)
                DELETE FROM enrollments WHERE student_id = secondary_id;

                -- 2. Update Attendance Records
                UPDATE attendance_records
                SET student_id = primary_id
                WHERE student_id = secondary_id
                AND NOT EXISTS (
                    SELECT 1 FROM attendance_records ar2
                    WHERE ar2.student_id = primary_id
                    AND ar2.course_id = attendance_records.course_id
                    AND ar2.date = attendance_records.date
                    AND ar2.session_number = attendance_records.session_number
                );
                DELETE FROM attendance_records WHERE student_id = secondary_id;

                -- 3. Update Student Grades
                UPDATE student_grades
                SET student_id = primary_id
                WHERE student_id = secondary_id
                AND NOT EXISTS (
                    SELECT 1 FROM student_grades sg2
                    WHERE sg2.student_id = primary_id
                    AND sg2.grade_item_id = student_grades.grade_item_id
                );
                DELETE FROM student_grades WHERE student_id = secondary_id;

                -- 4. Delete the secondary student
                DELETE FROM students WHERE id = secondary_id;
            END LOOP;
        END IF;
    END LOOP;
END $$;

-- Update Constraints
-- Drop the old per-owner unique constraint
ALTER TABLE students DROP CONSTRAINT IF EXISTS students_owner_id_university_id_key;

-- Add new global unique constraint
ALTER TABLE students ADD CONSTRAINT students_university_id_key UNIQUE (university_id);

SELECT 'Students Unified Successfully' as status;
