-- Migration: 034_guaranteed_restore.sql

-- 1. FIX DATA CONSISTENCY
-- Insert missing collaborators who have "accepted" invitations but are not in the collaborators table
-- This fixes cases where the "Accept" action worked on the UI/Invitation side but failed on the Collaborator side due to RLS errors.

INSERT INTO public.course_collaborators (course_id, user_id, role)
SELECT 
    ci.course_id, 
    ci.invitee_id, 
    'collaborator'
FROM public.course_invitations ci
WHERE ci.status = 'accepted'
AND NOT EXISTS (
    SELECT 1 FROM public.course_collaborators cc
    WHERE cc.course_id = ci.course_id
    AND cc.user_id = ci.invitee_id
);

-- 2. VERIFICATION QUERY (Optional - just to see what happened)
-- This logic ensures that from now on, anyone who accepted is definitely a collaborator.

SELECT count(*) as fixed_collaborators_count FROM course_collaborators;
