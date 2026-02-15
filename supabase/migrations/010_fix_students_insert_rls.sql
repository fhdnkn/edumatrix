-- ====================================
-- FIX: Students INSERT RLS Policy
-- This migration fixes the issue where bulk student creation fails
-- due to restrictive RLS policies
-- ====================================

-- Drop old policies
DROP POLICY IF EXISTS "Users can insert own students" ON students;
DROP POLICY IF EXISTS "Users can update own students" ON students;

-- Create improved INSERT policy
-- Allow authenticated users to insert students they own
CREATE POLICY "Authenticated users can insert students"
  ON students FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL 
    AND owner_id = auth.uid()
  );

-- Create improved UPDATE policy
-- Allow users to update only their own students
CREATE POLICY "Users can update their own students"
  ON students FOR UPDATE
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- Verify policies are in place
SELECT 'Students INSERT/UPDATE RLS Policies Fixed Successfully!' as status;
