-- Create a function to delete a user from auth.users
-- This function needs to be SECURITY DEFINER to access auth.users
CREATE OR REPLACE FUNCTION delete_user(user_id UUID)
RETURNS VOID AS $$
BEGIN
  -- Check if the executing user has permission (e.g., is an admin)
  -- For now, we'll rely on RLS policies on the profiles table to control who can call this,
  -- or we can add a check here.
  -- Ideally, check if the caller has 'users_manage' permission.
  
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
    AND (permissions->>'users_manage')::boolean = true
  ) THEN
    RAISE EXCEPTION 'Access denied. You do not have permission to delete users.';
  END IF;

  -- Delete from auth.users
  -- This will cascade to public.profiles if the FK is set up with ON DELETE CASCADE
  DELETE FROM auth.users WHERE id = user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
