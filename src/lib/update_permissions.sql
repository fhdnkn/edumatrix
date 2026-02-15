-- Update all profiles to include the 'quick_login_access' permission.
-- This defaults to true for everyone for now, so they can use the feature.
-- You can change the WHERE clause to target specific users if needed.

UPDATE public.profiles
SET permissions = permissions || '{"quick_login_access": true}'::jsonb;

-- Example: To revoke from a specific user
-- UPDATE public.profiles
-- SET permissions = permissions || '{"quick_login_access": false}'::jsonb
-- WHERE email = 'user@example.com';
