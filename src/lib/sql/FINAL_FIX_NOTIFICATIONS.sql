-- ================================================
-- COMPLETE FIX FOR NOTIFICATIONS RLS
-- ================================================
-- This will completely reset and fix all policies

-- Step 1: Disable RLS temporarily
ALTER TABLE notifications DISABLE ROW LEVEL SECURITY;
ALTER TABLE user_notifications_read DISABLE ROW LEVEL SECURITY;

-- Step 2: Drop ALL existing policies
DROP POLICY IF EXISTS "Users can view their notifications" ON notifications;
DROP POLICY IF EXISTS "Creators can insert notifications" ON notifications;
DROP POLICY IF EXISTS "Creators can update their notifications" ON notifications;
DROP POLICY IF EXISTS "Creators can delete their notifications" ON notifications;
DROP POLICY IF EXISTS "Users can view their read records" ON user_notifications_read;
DROP POLICY IF EXISTS "Users can mark notifications as read" ON user_notifications_read;
DROP POLICY IF EXISTS "Users can update their read records" ON user_notifications_read;

-- Step 3: Re-enable RLS
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_notifications_read ENABLE ROW LEVEL SECURITY;

-- Step 4: Create NEW simplified policies

-- Allow authenticated users to INSERT any notification
CREATE POLICY "Allow authenticated to create notifications"
  ON notifications FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Allow users to SELECT notifications meant for them
CREATE POLICY "Allow users to view their notifications"
  ON notifications FOR SELECT
  TO authenticated
  USING (
    is_active = TRUE
    AND (target_user_id IS NULL OR target_user_id = auth.uid())
  );

-- Allow creators to UPDATE their notifications
CREATE POLICY "Allow creators to update notifications"
  ON notifications FOR UPDATE
  TO authenticated
  USING (created_by = auth.uid())
  WITH CHECK (created_by = auth.uid());

-- Allow creators to DELETE their notifications
CREATE POLICY "Allow creators to delete notifications"
  ON notifications FOR DELETE
  TO authenticated
  USING (created_by = auth.uid());

-- Read tracking policies
CREATE POLICY "Allow users to view read records"
  ON user_notifications_read FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Allow users to insert read records"
  ON user_notifications_read FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Allow users to update read records"
  ON user_notifications_read FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Done! Try sending notifications now
