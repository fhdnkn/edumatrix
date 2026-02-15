-- Update RLS Policies for courses to allow collaborators to update settings

-- Drop existing update policy
DROP POLICY IF EXISTS "Users can update own courses" ON courses;

-- Create new update policy (allow owner OR collaborator)
CREATE POLICY "Users can update own or collaborated courses"
  ON courses FOR UPDATE
  USING (
    auth.uid() = owner_id 
    OR auth.email() = ANY(collaborators)
  );
