-- Add snoozed_until column to user_notifications_read table
ALTER TABLE user_notifications_read 
ADD COLUMN IF NOT EXISTS snoozed_until TIMESTAMP WITH TIME ZONE;

-- Comment describing usage logic
COMMENT ON COLUMN user_notifications_read.snoozed_until IS 'Timestamp until which the notification is hidden. If NULL or past, notification is visible (unless read).';

-- Ensure RLS allows users to update their own snoozed_until status
-- Note: Existing policy 'Users can insert/update their own read receipts' should cover this if defined broadly on the table.
-- Let's explicitly ensure update is allowed if not already.

CREATE POLICY "Users can update their own notification status"
ON user_notifications_read
FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- If the table doesn't have an insert policy for users (it typically should for read receipts), add one.
CREATE POLICY "Users can insert their own notification status"
ON user_notifications_read
FOR INSERT
WITH CHECK (auth.uid() = user_id);
