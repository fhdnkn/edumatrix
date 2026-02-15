-- Function to get server time in milliseconds
CREATE OR REPLACE FUNCTION get_server_time()
RETURNS bigint
LANGUAGE sql
SECURITY DEFINER
AS $$
  SELECT CAST(extract(epoch from now()) * 1000 AS bigint);
$$;

GRANT EXECUTE ON FUNCTION get_server_time() TO anon;
GRANT EXECUTE ON FUNCTION get_server_time() TO authenticated;
GRANT EXECUTE ON FUNCTION get_server_time() TO service_role;
