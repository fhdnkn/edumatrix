-- Migration: 039_ensure_invitations_visibility.sql

-- 1. Ensure is_course_owner exists and is SECURITY DEFINER (Bypasses RLS)
CREATE OR REPLACE FUNCTION public.is_course_owner(_course_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.courses
    WHERE id = _course_id
    AND owner_id = auth.uid()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. FIX COURSE_COLLABORATORS POLICIES
-- Drop potentially conflicting policies
DROP POLICY IF EXISTS "View course collaborators" ON course_collaborators;
DROP POLICY IF EXISTS "Course owners can add collaborators" ON course_collaborators;
DROP POLICY IF EXISTS "Course owners can remove collaborators" ON course_collaborators;
DROP POLICY IF EXISTS "Collaborators can view themselves" ON course_collaborators;

-- Re-create recursive-safe policies
CREATE POLICY "View course collaborators"
ON course_collaborators FOR SELECT
USING (
    public.is_course_owner(course_id) -- Owner can view all
    OR 
    user_id = auth.uid() -- User can view themselves
);

CREATE POLICY "Course owners can add collaborators"
ON course_collaborators FOR INSERT
WITH CHECK (
    public.is_course_owner(course_id) -- Owner can add
    OR
    (
        -- Invitees accepting invitations
        user_id = auth.uid()
        AND EXISTS (
             SELECT 1 FROM course_invitations  
             WHERE course_invitations.course_id = course_collaborators.course_id
             AND course_invitations.invitee_id = auth.uid()
             AND course_invitations.status IN ('pending', 'accepted')
        )
    )
);

CREATE POLICY "Course owners can remove collaborators"
ON course_collaborators FOR DELETE
USING (
    public.is_course_owner(course_id) -- Owner can remove
);

-- 3. FIX COURSE_INVITATIONS POLICIES
DROP POLICY IF EXISTS "Users can view their invitations" ON course_invitations;
DROP POLICY IF EXISTS "Course owners can send invitations" ON course_invitations;
DROP POLICY IF EXISTS "Invitees can update invitation status" ON course_invitations;
DROP POLICY IF EXISTS "Course owners can view sent invitations" ON course_invitations;
DROP POLICY IF EXISTS "Course owners can delete invitations" ON course_invitations;

CREATE POLICY "Users can view their invitations"
ON course_invitations FOR SELECT
USING (auth.uid() = invitee_id);

CREATE POLICY "Course owners can view sent invitations"
ON course_invitations FOR SELECT
USING (
    public.is_course_owner(course_id)
);

CREATE POLICY "Course owners can send invitations"
ON course_invitations FOR INSERT
WITH CHECK (
    public.is_course_owner(course_id)
);

CREATE POLICY "Invitees can update invitation status"
ON course_invitations FOR UPDATE
USING (auth.uid() = invitee_id);

CREATE POLICY "Course owners can delete invitations"
ON course_invitations FOR DELETE
USING (
    public.is_course_owner(course_id)
);
