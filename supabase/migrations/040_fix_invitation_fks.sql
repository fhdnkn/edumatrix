-- Migration: 040_fix_invitation_fks.sql

-- Repoint Foreign Keys to public.profiles instead of auth.users
-- This allows Supabase API to automatically detect relationships for joins (e.g. user:profiles!user_id)

-- 1. Course Collaborators
ALTER TABLE course_collaborators
DROP CONSTRAINT IF EXISTS course_collaborators_user_id_fkey;

ALTER TABLE course_collaborators
ADD CONSTRAINT course_collaborators_user_id_fkey
FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

-- 2. Course Invitations
ALTER TABLE course_invitations
DROP CONSTRAINT IF EXISTS course_invitations_invitee_id_fkey;

ALTER TABLE course_invitations
DROP CONSTRAINT IF EXISTS course_invitations_inviter_id_fkey;

ALTER TABLE course_invitations
ADD CONSTRAINT course_invitations_invitee_id_fkey
FOREIGN KEY (invitee_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE course_invitations
ADD CONSTRAINT course_invitations_inviter_id_fkey
FOREIGN KEY (inviter_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
