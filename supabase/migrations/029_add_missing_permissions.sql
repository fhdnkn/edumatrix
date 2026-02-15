-- Add Missing Permissions for New Tabs
-- This migration adds permissions for tabs that were missing specific permission checks

-- Update Admin Permissions (grant all new permissions)
UPDATE profiles
SET permissions = permissions || '{
    "analytics_access": true,
    "course_file_access": true,
    "academic_guidance_access": true,
    "control_work_access": true,
    "device_management_access": true,
    "quality_accreditation_access": true,
    "interactive_link_access": true
}'::jsonb
WHERE role = 'admin';

-- Update Instructor Permissions (supports both 'instructor' and 'lecturer' for compatibility)
UPDATE profiles
SET permissions = permissions || '{
    "analytics_access": true,
    "course_file_access": true,
    "academic_guidance_access": false,
    "control_work_access": false,
    "device_management_access": false,
    "quality_accreditation_access": false,
    "interactive_link_access": true
}'::jsonb
WHERE role IN ('instructor', 'lecturer');

-- Update Assistant Permissions
UPDATE profiles
SET permissions = permissions || '{
    "analytics_access": true,
    "course_file_access": false,
    "academic_guidance_access": false,
    "control_work_access": false,
    "device_management_access": false,
    "quality_accreditation_access": false,
    "interactive_link_access": false
}'::jsonb
WHERE role = 'assistant';

-- Update Student Permissions
UPDATE profiles
SET permissions = permissions || '{
    "analytics_access": false,
    "course_file_access": false,
    "academic_guidance_access": false,
    "control_work_access": false,
    "device_management_access": false,
    "quality_accreditation_access": false,
    "interactive_link_access": false
}'::jsonb
WHERE role = 'student';

-- Verify the update
SELECT 
    role,
    COUNT(*) as user_count,
    jsonb_pretty(permissions) as sample_permissions
FROM profiles
WHERE role IN ('admin', 'instructor', 'lecturer', 'assistant', 'student')
GROUP BY role, permissions
ORDER BY role;

