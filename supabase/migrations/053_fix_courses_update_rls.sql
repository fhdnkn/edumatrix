-- Migration: 053_fix_courses_update_rls.sql
-- Fix: Allow owners and collaborators to actually UPDATE courses (not just SELECT)

-- Drop the existing update policy
DROP POLICY IF EXISTS "Users can update own or collaborated courses" ON courses;
DROP POLICY IF EXISTS "Users can update own courses" ON courses;

-- Create a proper UPDATE policy with USING and WITH CHECK
CREATE POLICY "Users can update own or collaborated courses"
ON courses FOR UPDATE
USING (
    -- Can select/see the row if owner or collaborator
    auth.uid() = owner_id 
    OR auth.email() = ANY(collaborators)
    OR EXISTS (
        SELECT 1 FROM course_collaborators
        WHERE course_id = courses.id 
        AND user_id = auth.uid()
    )
)
WITH CHECK (
    -- Can actually modify the row if owner or collaborator
    auth.uid() = owner_id 
    OR auth.email() = ANY(collaborators)
    OR EXISTS (
        SELECT 1 FROM course_collaborators
        WHERE course_id = courses.id 
        AND user_id = auth.uid()
    )
);

-- Grant update on specific columns if needed (optional, usually not required)
-- GRANT UPDATE ON courses TO authenticated;
