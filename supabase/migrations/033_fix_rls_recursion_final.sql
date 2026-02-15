-- Migration: 033_fix_rls_recursion_final.sql

-- 1. Create a helper function to check course ownership without triggering RLS recursion
-- SECURITY DEFINER means it runs with the privileges of the creator (admin), bypassing RLS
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

-- 2. Update course_collaborators policies to use the function instead of direct table access
DROP POLICY IF EXISTS "View course collaborators" ON course_collaborators;
CREATE POLICY "View course collaborators"
ON course_collaborators FOR SELECT
USING (
    public.is_course_owner(course_id)
    OR 
    user_id = auth.uid()
);

DROP POLICY IF EXISTS "Course owners can add collaborators" ON course_collaborators;
CREATE POLICY "Course owners can add collaborators"
ON course_collaborators FOR INSERT
WITH CHECK (
    public.is_course_owner(course_id)
    OR
    (
        user_id = auth.uid()
        AND EXISTS (
             SELECT 1 FROM course_invitations  
             WHERE course_invitations.course_id = course_collaborators.course_id
             AND course_invitations.invitee_id = auth.uid()
             AND course_invitations.status IN ('pending', 'accepted')
        )
    )
);

DROP POLICY IF EXISTS "Course owners can remove collaborators" ON course_collaborators;
CREATE POLICY "Course owners can remove collaborators"
ON course_collaborators FOR DELETE
USING (
    public.is_course_owner(course_id)
);

-- 3. The courses policy remains the same, but now it's safe because course_collaborators won't recurse back to courses RLS
-- (Re-applying it just to be sure it's the latest version from 032)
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
);
