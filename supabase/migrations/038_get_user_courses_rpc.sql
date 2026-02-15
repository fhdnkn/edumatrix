-- Migration: 038_get_user_courses_rpc.sql

-- Create a secure RPC function to fetch courses for a specific user
-- This handles the complex OR logic (owner OR collaborator array OR collaborator table)
-- and ensures that only relevant courses are returned when an Admin impersonates a user.

CREATE OR REPLACE FUNCTION public.get_user_courses(_user_id UUID)
RETURNS SETOF courses AS $$
DECLARE
  _user_email TEXT;
BEGIN
  -- Get user email for legacy check
  SELECT email INTO _user_email FROM public.profiles WHERE id = _user_id;

  RETURN QUERY
  SELECT * FROM public.courses
  WHERE 
    owner_id = _user_id
    OR 
    (_user_email IS NOT NULL AND _user_email = ANY(collaborators))
    OR
    EXISTS (
        SELECT 1 FROM course_collaborators
        WHERE course_id = courses.id 
        AND user_id = _user_id
    )
  ORDER BY created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
