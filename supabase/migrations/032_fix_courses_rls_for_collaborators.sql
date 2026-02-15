-- Migration: 032_fix_courses_rls_for_collaborators.sql

-- Update the "Users can view own or collaborated courses" policy regarding courses
DROP POLICY IF EXISTS "Users can view own or collaborated courses" ON courses;

CREATE POLICY "Users can view own or collaborated courses"
ON courses FOR SELECT
USING (
    -- User is the owner
    auth.uid() = owner_id 
    OR 
    -- User is in the collaborators array (legacy support)
    auth.email() = ANY(collaborators)
    OR
    -- User is in the course_collaborators table (new system)
    EXISTS (
        SELECT 1 FROM course_collaborators
        WHERE course_id = courses.id 
        AND user_id = auth.uid()
    )
);

-- Also ensure fetching works
-- (The previous policy should cover it, but let's double check insert/update policies if needed)
-- Collaborators usually shouldn't delete courses, but might need to view enrollments etc.
-- We might need to update other policies that relied on the array.

-- Update Enrollments View Policy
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
                SELECT 1 FROM course_collaborators
                WHERE course_id = courses.id
                AND user_id = auth.uid()
            )
        )
    )
);
