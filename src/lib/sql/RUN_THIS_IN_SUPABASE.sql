-- ========================================
-- FIXED RPC FUNCTION - RUN THIS
-- ========================================

DROP FUNCTION IF EXISTS get_all_users();

CREATE OR REPLACE FUNCTION get_all_users()
RETURNS TABLE (
  id UUID,
  email TEXT,
  name TEXT
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    au.id,
    au.email::TEXT,
    COALESCE(
      (au.raw_user_meta_data->>'name')::TEXT,
      (au.raw_user_meta_data->>'full_name')::TEXT,
      au.email::TEXT
    ) as name
  FROM auth.users au
  WHERE au.email IS NOT NULL
  ORDER BY 
    COALESCE(
      (au.raw_user_meta_data->>'name')::TEXT,
      (au.raw_user_meta_data->>'full_name')::TEXT,
      au.email::TEXT
    ) ASC;
END;
$$;

GRANT EXECUTE ON FUNCTION get_all_users() TO authenticated;
