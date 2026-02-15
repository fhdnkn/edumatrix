-- Migration: 035_allow_view_invited_courses.sql

-- Enable users to view courses they have a pending invitation for
-- This allows the invitation notification to display the course name and details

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
    OR
    -- User has a pending invitation
    EXISTS (
        SELECT 1 FROM course_invitations
        WHERE course_id = courses.id
        AND invitee_id = auth.uid()
        AND status = 'pending'
    )
);
