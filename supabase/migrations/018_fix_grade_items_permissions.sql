-- Ensure RLS is disabled for grade_items to allow updates
ALTER TABLE grade_items DISABLE ROW LEVEL SECURITY;

-- Grant permissions just in case
GRANT ALL ON grade_items TO postgres, anon, authenticated, service_role;

SELECT 'Permissions fixed for grade_items' as status;
