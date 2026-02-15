-- Migration: 036_fix_invitations_recursion.sql

-- Fix recursion by using SECURITY DEFINER function in course_invitations policies
-- preventing the cycle: courses -> course_invitations -> courses

-- 1. Update "Course owners can send invitations" to use is_course_owner
DROP POLICY IF EXISTS "Course owners can send invitations" ON course_invitations;
CREATE POLICY "Course owners can send invitations"
ON course_invitations FOR INSERT
WITH CHECK (
    public.is_course_owner(course_id)
);

-- 2. Update "Course owners can view sent invitations" to use is_course_owner
DROP POLICY IF EXISTS "Course owners can view sent invitations" ON course_invitations;
CREATE POLICY "Course owners can view sent invitations"
ON course_invitations FOR SELECT
USING (
    public.is_course_owner(course_id)
);

-- 3. Re-apply the courses policy from 035 that allows invited users to view the course
-- Now it is safe because course_invitations policies won't recurse back to courses
DROP POLICY IF EXISTS "Users can view own or collaborated courses" ON courses;
CREATE POLICY "Users can view own or collaborated courses"
ON courses FOR SELECT
USING (
    -- User is the owner
    owner_id = auth.uid()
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
