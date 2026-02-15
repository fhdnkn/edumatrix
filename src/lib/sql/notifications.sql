-- Notifications System Tables

-- Table for storing notifications
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('update', 'announcement', 'personal')),
  target_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  created_by UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  expires_at TIMESTAMP WITH TIME ZONE,
  is_active BOOLEAN DEFAULT TRUE
);

-- Table for tracking which users have read which notifications
CREATE TABLE IF NOT EXISTS user_notifications_read (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  notification_id UUID REFERENCES notifications(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  read_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(notification_id, user_id)
);

-- Indexes for better performance
CREATE INDEX IF NOT EXISTS idx_notifications_target_user ON notifications(target_user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_active ON notifications(is_active) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_user_notifications_read_user ON user_notifications_read(user_id);
CREATE INDEX IF NOT EXISTS idx_user_notifications_read_notification ON user_notifications_read(notification_id);

-- RLS Policies

-- Enable RLS
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_notifications_read ENABLE ROW LEVEL SECURITY;

-- Notifications policies
-- Users can view notifications targeted to them or general notifications
CREATE POLICY "Users can view their notifications"
  ON notifications FOR SELECT
  USING (
    is_active = TRUE
    AND (expires_at IS NULL OR expires_at > NOW())
    AND (target_user_id IS NULL OR target_user_id = auth.uid())
  );

-- Only creators can insert notifications (admins)
CREATE POLICY "Creators can insert notifications"
  ON notifications FOR INSERT
  WITH CHECK (created_by = auth.uid());

-- Only creators can update their notifications
CREATE POLICY "Creators can update their notifications"
  ON notifications FOR UPDATE
  USING (created_by = auth.uid())
  WITH CHECK (created_by = auth.uid());

-- Only creators can delete their notifications
CREATE POLICY "Creators can delete their notifications"
  ON notifications FOR DELETE
  USING (created_by = auth.uid());

-- User notifications read policies
-- Users can view their own read records
CREATE POLICY "Users can view their read records"
  ON user_notifications_read FOR SELECT
  USING (user_id = auth.uid());

-- Users can mark notifications as read
CREATE POLICY "Users can mark notifications as read"
  ON user_notifications_read FOR INSERT
  WITH CHECK (user_id = auth.uid());

-- Users can update their read records
CREATE POLICY "Users can update their read records"
  ON user_notifications_read FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
