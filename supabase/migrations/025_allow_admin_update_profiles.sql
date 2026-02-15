-- Allow admins to update any profile
-- This is required for the Users Management feature to work correctly

-- First, drop existing restrictive policies if they conflict (optional, but safer to just add new ones as they are OR-ed)
-- However, we want to ensure this works.

CREATE POLICY "Admins can update all profiles"
  ON profiles FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Also ensure they can select all profiles (if not already enabled)
CREATE POLICY "Admins can view all profiles"
  ON profiles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );
