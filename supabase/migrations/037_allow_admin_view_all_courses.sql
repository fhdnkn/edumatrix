-- Migration: 037_allow_admin_view_all_courses.sql

-- Update the "Users can view own or collaborated courses" policy on courses table
-- to explicitly allow admins to view ALL courses. This is required for the "View as User" feature.

DROP POLICY IF EXISTS "Users can view own or collaborated courses" ON courses;

CREATE POLICY "Users can view own or collaborated courses"
ON courses FOR SELECT
USING (
    auth.uid() = owner_id 
    OR 
    auth.email() = ANY(collaborators)
    OR
    EXISTS (
        SELECT 1 FROM course_collaborators
        WHERE course_id = courses.id 
        AND user_id = auth.uid()
    )
    OR
    public.is_admin() -- Allow admins to see everything using the secure helper function
);
