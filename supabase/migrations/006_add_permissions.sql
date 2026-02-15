-- ====================================
-- ADD PERMISSIONS COLUMN TO PROFILES
-- ====================================

-- Add permissions column if it doesn't exist
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS permissions JSONB DEFAULT '{
  "overview_view": true,
  "users_manage": false,
  "surveys_analyze": false,
  "schedules_create": false
}'::jsonb;

-- Grant ALL permissions to admin users
UPDATE profiles 
SET permissions = '{
  "overview_view": true,
  "users_manage": true,
  "surveys_analyze": true,
  "schedules_create": true
}'::jsonb
WHERE role = 'admin';

-- Default permissions for instructors (only attendance)
UPDATE profiles 
SET permissions = '{
  "overview_view": true,
  "users_manage": false,
  "surveys_analyze": false,
  "schedules_create": false
}'::jsonb
WHERE role = 'instructor' AND permissions IS NULL;

SELECT 'Permissions added successfully!' as status;
