-- ====================================
-- CREATE ADMIN ACCOUNT
-- ====================================

-- This creates the admin account in Supabase
-- Run this in Supabase SQL Editor

-- First, create the admin user profile manually
-- (The user must be created in Supabase Dashboard first)

-- Update the role of admin user to 'admin'
-- Replace 'admin@evamatrix.com' with the actual admin email if different

UPDATE profiles 
SET role = 'admin'
WHERE email = 'admin@evamatrix.com';

-- If the profile doesn't exist yet, create it manually:
-- (Only run this if the admin user already exists in auth.users)

-- INSERT INTO profiles (id, email, full_name, role)
-- SELECT id, email, 'Admin User', 'admin'
-- FROM auth.users
-- WHERE email = 'admin@evamatrix.com';

SELECT 'Admin role updated successfully!' as status;
