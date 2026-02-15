-- ========================================
-- FIX RLS POLICIES - RUN THIS IN SUPABASE
-- ========================================
-- This fixes the permission issue for creating notifications

-- Drop and recreate the insert policy to allow sending to any user
DROP POLICY IF EXISTS "Creators can insert notifications" ON notifications;

CREATE POLICY "Creators can insert notifications"
  ON notifications FOR INSERT
  WITH CHECK (
    created_by = auth.uid()
    -- Allow creating notifications for any target_user_id
    -- The creator must be authenticated, but can target anyone
  );

-- Also update the select policy to ensure it works correctly
DROP POLICY IF EXISTS "Users can view their notifications" ON notifications;

CREATE POLICY "Users can view their notifications"
  ON notifications FOR SELECT
  USING (
    is_active = TRUE
    AND (
      -- General notifications (no target)
      target_user_id IS NULL 
      OR 
      -- Personal notifications for this user
      target_user_id = auth.uid()
    )
    AND (
      -- Not expired or no expiration
      expires_at IS NULL 
      OR 
      expires_at > NOW()
    )
  );

-- Done! Now try sending notifications again
