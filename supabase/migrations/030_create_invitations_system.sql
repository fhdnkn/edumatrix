-- Course Invitations and Collaborators System
-- Migration: 030_create_invitations_system.sql

-- Drop existing tables if they exist (for clean re-run)
DROP TABLE IF EXISTS course_invitations CASCADE;
DROP TABLE IF EXISTS course_collaborators CASCADE;

-- Course Invitations Table
CREATE TABLE IF NOT EXISTS course_invitations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    inviter_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    invitee_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(course_id, invitee_id)
);

-- Course Collaborators Table
CREATE TABLE IF NOT EXISTS course_collaborators (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'collaborator' CHECK (role IN ('owner', 'collaborator')),
    added_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(course_id, user_id)
);

-- Enable RLS
ALTER TABLE course_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE course_collaborators ENABLE ROW LEVEL SECURITY;

-- RLS Policies for course_invitations

-- Users can view invitations sent to them
DROP POLICY IF EXISTS "Users can view their invitations" ON course_invitations;
CREATE POLICY "Users can view their invitations"
ON course_invitations FOR SELECT
USING (auth.uid() = invitee_id);

-- Course owners can send invitations
DROP POLICY IF EXISTS "Course owners can send invitations" ON course_invitations;
CREATE POLICY "Course owners can send invitations"
ON course_invitations FOR INSERT
WITH CHECK (
    EXISTS (
        SELECT 1 FROM courses
        WHERE id = course_id AND owner_id = auth.uid()
    )
);

-- Invitees can update their invitations
DROP POLICY IF EXISTS "Invitees can update invitation status" ON course_invitations;
CREATE POLICY "Invitees can update invitation status"
ON course_invitations FOR UPDATE
USING (auth.uid() = invitee_id);

-- Course owners can view invitations they sent
DROP POLICY IF EXISTS "Course owners can view sent invitations" ON course_invitations;
CREATE POLICY "Course owners can view sent invitations"
ON course_invitations FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM courses
        WHERE id = course_id AND owner_id = auth.uid()
    )
);

-- RLS Policies for course_collaborators

-- View collaborators if you're the course owner or a collaborator
DROP POLICY IF EXISTS "View course collaborators" ON course_collaborators;
CREATE POLICY "View course collaborators"
ON course_collaborators FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM courses
        WHERE id = course_id AND owner_id = auth.uid()
    )
    OR user_id = auth.uid()
);

-- Course owners can add collaborators, OR users accepting their own invitations
DROP POLICY IF EXISTS "Course owners can add collaborators" ON course_collaborators;
CREATE POLICY "Course owners can add collaborators"
ON course_collaborators FOR INSERT
WITH CHECK (
    -- Allow if user is the course owner
    EXISTS (
        SELECT 1 FROM courses
        WHERE courses.id = course_id AND courses.owner_id = auth.uid()
    )
    OR
    -- Allow if user has an invitation for this course (pending OR accepted)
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

-- Course owners can remove collaborators
DROP POLICY IF EXISTS "Course owners can remove collaborators" ON course_collaborators;
CREATE POLICY "Course owners can remove collaborators"
ON course_collaborators FOR DELETE
USING (
    EXISTS (
        SELECT 1 FROM courses
        WHERE id = course_id AND owner_id = auth.uid()
    )
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_course_invitations_invitee ON course_invitations(invitee_id);
CREATE INDEX IF NOT EXISTS idx_course_invitations_course ON course_invitations(course_id);
CREATE INDEX IF NOT EXISTS idx_course_invitations_status ON course_invitations(status);
CREATE INDEX IF NOT EXISTS idx_course_collaborators_course ON course_collaborators(course_id);
CREATE INDEX IF NOT EXISTS idx_course_collaborators_user ON course_collaborators(user_id);

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_course_invitations_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER course_invitations_updated_at
BEFORE UPDATE ON course_invitations
FOR EACH ROW
EXECUTE FUNCTION update_course_invitations_updated_at();
